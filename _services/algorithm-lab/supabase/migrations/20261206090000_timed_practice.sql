begin;

create table if not exists public.dju_algolab_timed_runs (
  student_id uuid not null references public.dju_algolab_students(id) on delete cascade,
  edition text not null,
  started_at timestamptz not null,
  deadline_at timestamptz not null,
  finished_at timestamptz,
  last_hint_at timestamptz,
  hint_count integer not null default 0 check (hint_count between 0 and 360),
  primary key (student_id, edition)
);

alter table public.dju_algolab_timed_runs enable row level security;
revoke all on public.dju_algolab_timed_runs from public, anon, authenticated;
grant select, insert, update on public.dju_algolab_timed_runs to service_role;

create or replace function public.dju_algolab_timed_practice(
  p_student uuid, p_edition text, p_action text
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
  if p_action not in ('status', 'start', 'finish', 'hint') then
    raise exception 'Unsupported timed practice action';
  end if;
  if p_action = 'start' then
    v_now := clock_timestamp();
    insert into public.dju_algolab_timed_runs(student_id, edition, started_at, deadline_at)
    values (p_student, p_edition, v_now, v_now + interval '2 hours')
    on conflict (student_id, edition) do nothing;
  end if;

  select * into v_run from public.dju_algolab_timed_runs
  where student_id = p_student and edition = p_edition for update;
  v_now := clock_timestamp();
  if not found then
    return jsonb_build_object('state', 'ready', 'serverNow', v_now);
  end if;
  v_next := coalesce(v_run.last_hint_at, v_run.started_at) + interval '20 seconds';

  if p_action = 'finish' and v_run.finished_at is null then
    update public.dju_algolab_timed_runs set finished_at = least(v_now, deadline_at)
    where student_id = p_student and edition = p_edition returning * into v_run;
  end if;

  if v_run.finished_at is not null or v_now >= v_run.deadline_at then
    v_result := 'complete';
  elsif p_action = 'hint' then
    if v_now < v_next or v_run.hint_count >= 360 then
      v_result := 'wait';
    else
      update public.dju_algolab_timed_runs
      set last_hint_at = v_now, hint_count = hint_count + 1
      where student_id = p_student and edition = p_edition;
      v_next := v_now + interval '20 seconds';
      v_result := 'claimed';
    end if;
  end if;

  return jsonb_build_object(
    'state', v_result, 'serverNow', v_now, 'startedAt', v_run.started_at,
    'deadlineAt', v_run.deadline_at, 'finishedAt', v_run.finished_at, 'nextHintAt', v_next
  );
end;
$$;

revoke all on function public.dju_algolab_timed_practice(uuid,text,text) from public, anon, authenticated;
grant execute on function public.dju_algolab_timed_practice(uuid,text,text) to service_role;
commit;
