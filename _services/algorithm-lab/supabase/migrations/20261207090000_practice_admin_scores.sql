begin;

alter table public.dju_algolab_timed_runs
  add column if not exists submitted_score numeric(4,1),
  add column if not exists solved_count smallint;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.dju_algolab_timed_runs'::regclass and conname = 'dju_algolab_timed_runs_valid_score'
  ) then
    alter table public.dju_algolab_timed_runs add constraint dju_algolab_timed_runs_valid_score check (
      (submitted_score is null and solved_count is null)
      or (finished_at is not null and submitted_score is not null and solved_count is not null
        and submitted_score between 0 and 100 and solved_count between 0 and 15)
    );
  end if;
end;
$$;

create or replace function public.dju_algolab_timed_submit(
  p_student uuid, p_edition text, p_attempt integer, p_answer_attempt integer,
  p_score numeric, p_solved integer
) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_run jsonb;
begin
  v_run := public.dju_algolab_timed_practice(p_student, p_edition, 'finish', p_attempt, p_answer_attempt);
  if (v_run->>'attempt')::integer = p_attempt
      and (v_run->>'answerAttempt')::integer = p_answer_attempt
      and v_run->>'finishedAt' is not null then
    update public.dju_algolab_timed_runs
    set submitted_score = p_score, solved_count = p_solved
    where student_id = p_student and edition = p_edition and attempt = p_attempt
      and submitted_score is null;
    return v_run || jsonb_build_object('scoreSaved', true);
  end if;
  return v_run;
end;
$$;

create or replace function public.dju_algolab_timed_restore_scores(p_student uuid, p_edition text, p_scores jsonb)
returns integer
language sql
set search_path = ''
as $$
  with restored as (
    update public.dju_algolab_timed_runs as run
    set submitted_score = history.score, solved_count = history.solved
    from jsonb_to_recordset(p_scores) as history(
      attempt integer, answer_attempt integer, started_at timestamptz, finished_at timestamptz,
      score numeric, solved integer
    )
    where run.student_id = p_student and run.edition = p_edition and run.attempt = history.attempt
      and run.answer_attempt = history.answer_attempt and run.started_at = history.started_at
      and run.finished_at = history.finished_at and run.submitted_score is null
    returning run.attempt
  )
  select count(*)::integer from restored;
$$;

create or replace function public.dju_algolab_timed_dashboard(p_edition text)
returns jsonb
language sql stable
set search_path = ''
as $$
  with history as (
    select student_id, jsonb_agg(jsonb_build_object(
      'attempt', attempt, 'answerAttempt', answer_attempt, 'startedAt', started_at,
      'finishedAt', finished_at, 'score', submitted_score, 'solved', solved_count
    ) order by attempt desc) as attempts
    from public.dju_algolab_timed_runs
    where edition = p_edition
    group by student_id
  )
  select jsonb_build_object(
    'students', coalesce(jsonb_agg(jsonb_build_object(
      'id', student.id, 'section', student.section, 'student_no', student.student_no,
      'name', student.name, 'attempts', coalesce(history.attempts, '[]'::jsonb)
    ) order by student.section, student.student_no), '[]'::jsonb),
    'updated_at', statement_timestamp()
  )
  from public.dju_algolab_students as student
  left join history on history.student_id = student.id
  where student.section in ('01', '02');
$$;

revoke all on function public.dju_algolab_timed_submit(uuid,text,integer,integer,numeric,integer) from public, anon, authenticated;
revoke all on function public.dju_algolab_timed_restore_scores(uuid,text,jsonb) from public, anon, authenticated;
revoke all on function public.dju_algolab_timed_dashboard(text) from public, anon, authenticated;
grant execute on function public.dju_algolab_timed_submit(uuid,text,integer,integer,numeric,integer) to service_role;
grant execute on function public.dju_algolab_timed_restore_scores(uuid,text,jsonb) to service_role;
grant execute on function public.dju_algolab_timed_dashboard(text) to service_role;
notify pgrst, 'reload schema';
commit;
