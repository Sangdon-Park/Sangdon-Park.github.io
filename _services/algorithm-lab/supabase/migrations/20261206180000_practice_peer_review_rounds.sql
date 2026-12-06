begin;

alter table public.dju_algolab_peer_reviews
  add column if not exists activity_round smallint not null default 0 check (activity_round between 0 and 2),
  add column if not exists practice jsonb;

drop index if exists public.dju_algolab_peer_one_active;
create unique index dju_algolab_peer_one_active
  on public.dju_algolab_peer_reviews(owner_id, problem, language, activity_round) where reflected_at is null;
drop index if exists public.dju_algolab_peer_waiting;
create index dju_algolab_peer_waiting
  on public.dju_algolab_peer_reviews(section, problem, language, activity_round, skill_band) where partner_id is null;

create or replace function public.dju_algolab_peer_enqueue(
  p_id uuid, p_student uuid, p_section text, p_problem text, p_language text,
  p_code text, p_explanation text, p_skill integer, p_band integer,
  p_round smallint, p_practice jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  mine public.dju_algolab_peer_reviews;
  candidate public.dju_algolab_peer_reviews;
begin
  perform pg_advisory_xact_lock(hashtext('dju-peer:' || p_section || ':' || p_problem || ':' || p_language || ':' || p_round));
  select * into mine from public.dju_algolab_peer_reviews where id = p_id;
  if found then
    if mine.owner_id <> p_student then raise exception 'Review ID conflict'; end if;
    return to_jsonb(mine);
  end if;

  select * into mine from public.dju_algolab_peer_reviews
    where owner_id = p_student and problem = p_problem and language = p_language
      and activity_round = p_round and reflected_at is null;
  if found then return to_jsonb(mine); end if;

  insert into public.dju_algolab_peer_reviews
    (id, owner_id, section, problem, language, original_code, explanation, skill_count, skill_band, activity_round, practice)
  values (p_id, p_student, p_section, p_problem, p_language, p_code, p_explanation, p_skill, p_band, p_round, p_practice)
  returning * into mine;

  select * into candidate from public.dju_algolab_peer_reviews
    where id <> mine.id and owner_id <> p_student and partner_id is null
      and section = p_section and problem = p_problem and language = p_language
      and activity_round = p_round and skill_band = p_band
    order by abs(skill_count - p_skill), created_at, id limit 1 for update;
  if found then
    update public.dju_algolab_peer_reviews set partner_id = mine.id, matched_at = now() where id = candidate.id;
    update public.dju_algolab_peer_reviews set partner_id = candidate.id, matched_at = now()
      where id = mine.id returning * into mine;
  end if;
  return to_jsonb(mine);
end;
$$;

create or replace function public.dju_algolab_peer_enqueue(
  p_id uuid, p_student uuid, p_section text, p_problem text, p_language text,
  p_code text, p_explanation text, p_skill integer, p_band integer
) returns jsonb language sql security definer set search_path = '' as $$
  select public.dju_algolab_peer_enqueue(p_id, p_student, p_section, p_problem, p_language,
    p_code, p_explanation, p_skill, p_band, 0::smallint, null::jsonb);
$$;

revoke all on function public.dju_algolab_peer_enqueue(uuid,uuid,text,text,text,text,text,integer,integer,smallint,jsonb)
  from public, anon, authenticated;
grant execute on function public.dju_algolab_peer_enqueue(uuid,uuid,text,text,text,text,text,integer,integer,smallint,jsonb)
  to service_role;
notify pgrst, 'reload schema';
commit;
