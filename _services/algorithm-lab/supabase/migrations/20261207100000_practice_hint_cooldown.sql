begin;

create or replace function public.dju_algolab_timed_practice(
  p_student uuid, p_edition text, p_action text, p_attempt integer, p_answer_attempt integer
) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_run public.dju_algolab_timed_runs%rowtype;
  v_now timestamptz;
  v_next timestamptz;
  v_hint_interval constant interval := interval '10 seconds';
  v_result text := 'active';
begin
  if p_action not in ('status', 'start', 'restart', 'restart-fresh', 'finish', 'hint') then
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
  if p_action in ('restart', 'restart-fresh') and v_run.finished_at is not null
      and p_attempt = v_run.attempt and coalesce(p_answer_attempt, 1) = v_run.answer_attempt then
    insert into public.dju_algolab_timed_runs(student_id, edition, attempt, started_at, last_hint_at, answer_attempt)
    values (p_student, p_edition, v_run.attempt + 1, v_now, v_run.last_hint_at,
      case when p_action = 'restart-fresh' then v_run.attempt + 1 else v_run.answer_attempt end)
    on conflict (student_id, edition, attempt) do nothing;
    select * into v_run from public.dju_algolab_timed_runs
    where student_id = p_student and edition = p_edition
    order by attempt desc limit 1 for update;
    v_now := clock_timestamp();
  end if;
  v_next := coalesce(v_run.last_hint_at + v_hint_interval, v_run.started_at);

  if p_action = 'finish' and v_run.finished_at is null and coalesce(p_attempt, 1) = v_run.attempt
      and coalesce(p_answer_attempt, 1) = v_run.answer_attempt then
    update public.dju_algolab_timed_runs set finished_at = v_now
    where student_id = p_student and edition = p_edition and attempt = v_run.attempt returning * into v_run;
  end if;

  if v_run.finished_at is not null then
    v_result := 'complete';
  elsif p_action = 'hint' and coalesce(p_attempt, 1) = v_run.attempt
      and coalesce(p_answer_attempt, 1) = v_run.answer_attempt then
    if v_now < v_next then
      v_result := 'wait';
    else
      update public.dju_algolab_timed_runs
      set last_hint_at = v_now, hint_count = hint_count + 1
      where student_id = p_student and edition = p_edition and attempt = v_run.attempt;
      v_next := v_now + v_hint_interval;
      v_result := 'claimed';
    end if;
  end if;

  return jsonb_build_object(
    'state', v_result, 'serverNow', v_now, 'attempt', v_run.attempt, 'answerAttempt', v_run.answer_attempt,
    'startedAt', v_run.started_at, 'finishedAt', v_run.finished_at, 'nextHintAt', v_next,
    'deadlineAt', coalesce(v_run.deadline_at, v_run.started_at + interval '2 hours')
  );
end;
$$;

notify pgrst, 'reload schema';
commit;
