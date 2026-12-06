begin;

alter table public.dju_algolab_timed_runs
  add column if not exists attempt integer not null default 1 check (attempt > 0),
  alter column deadline_at drop not null,
  drop constraint if exists dju_algolab_timed_runs_pkey,
  add primary key (student_id, edition, attempt),
  drop constraint if exists dju_algolab_timed_runs_hint_count_check,
  add constraint dju_algolab_timed_runs_hint_count_check check (hint_count >= 0);

create or replace function public.dju_algolab_timed_practice(
  p_student uuid, p_edition text, p_action text, p_attempt integer
) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_run public.dju_algolab_timed_runs%rowtype;
  v_now timestamptz;
  v_next timestamptz;
  v_result text := 'active';
begin
  if p_action not in ('status', 'start', 'restart', 'finish', 'hint') then
    raise exception 'Unsupported practice action';
  end if;
  if p_action = 'start' then
    insert into public.dju_algolab_timed_runs(student_id, edition, started_at)
    values (p_student, p_edition, clock_timestamp())
    on conflict (student_id, edition, attempt) do nothing;
  end if;

  select * into v_run from public.dju_algolab_timed_runs
  where student_id = p_student and edition = p_edition
  order by attempt desc limit 1 for update;
  v_now := clock_timestamp();
  if not found then
    return jsonb_build_object('state', 'ready', 'serverNow', v_now);
  end if;
  if p_action = 'restart' and v_run.finished_at is not null and p_attempt = v_run.attempt then
    insert into public.dju_algolab_timed_runs(student_id, edition, attempt, started_at, last_hint_at)
    values (p_student, p_edition, v_run.attempt + 1, v_now, v_run.last_hint_at)
    on conflict (student_id, edition, attempt) do nothing;
    select * into v_run from public.dju_algolab_timed_runs
    where student_id = p_student and edition = p_edition
    order by attempt desc limit 1 for update;
    v_now := clock_timestamp();
  end if;
  v_next := coalesce(v_run.last_hint_at + interval '20 seconds', v_run.started_at);

  if p_action = 'finish' and v_run.finished_at is null and coalesce(p_attempt, 1) = v_run.attempt then
    update public.dju_algolab_timed_runs set finished_at = v_now
    where student_id = p_student and edition = p_edition and attempt = v_run.attempt returning * into v_run;
  end if;

  if v_run.finished_at is not null then
    v_result := 'complete';
  elsif p_action = 'hint' and coalesce(p_attempt, 1) = v_run.attempt then
    if v_now < v_next then
      v_result := 'wait';
    else
      update public.dju_algolab_timed_runs
      set last_hint_at = v_now, hint_count = hint_count + 1
      where student_id = p_student and edition = p_edition and attempt = v_run.attempt;
      v_next := v_now + interval '20 seconds';
      v_result := 'claimed';
    end if;
  end if;

  return jsonb_build_object(
    'state', v_result, 'serverNow', v_now, 'attempt', v_run.attempt, 'startedAt', v_run.started_at,
    'finishedAt', v_run.finished_at, 'nextHintAt', v_next,
    -- Cached clients still parse this timestamp until they reload the page.
    'deadlineAt', coalesce(v_run.deadline_at, v_run.started_at + interval '2 hours')
  );
end;
$$;

create or replace function public.dju_algolab_timed_practice(
  p_student uuid, p_edition text, p_action text
) returns jsonb
language sql
set search_path = ''
as $$
  select public.dju_algolab_timed_practice(p_student, p_edition, p_action, null::integer);
$$;

revoke all on function public.dju_algolab_timed_practice(uuid,text,text,integer) from public, anon, authenticated;
grant execute on function public.dju_algolab_timed_practice(uuid,text,text,integer) to service_role;
revoke all on function public.dju_algolab_timed_practice(uuid,text,text) from public, anon, authenticated;
grant execute on function public.dju_algolab_timed_practice(uuid,text,text) to service_role;
notify pgrst, 'reload schema';
commit;
