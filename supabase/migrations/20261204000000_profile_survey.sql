-- Stores the optional signup survey on each account's profile, and exposes it
-- to research ONLY through a de-identified view, so a person's background and
-- medication history can be compared with the entries they submit over time.
--
-- Safe to re-run: every statement is idempotent. This file also (re)creates the
-- research view from 20261203000000_research_view.sql with extra columns, so
-- it is fine to run only this one.
--
-- Date of birth is intentionally NOT stored (it is only used in the browser to
-- confirm the person is 18+).

-- ---------------------------------------------------------------------------
-- 1. profiles: one row per account, holds the survey answers
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  preferred_name text,
  created_at timestamptz not null default now()
);

-- Column names match src/lib/survey.ts. The checks cap sizes so one account
-- can't store an arbitrarily large payload.
alter table public.profiles
  add column if not exists gender text check (char_length(gender) <= 200),
  add column if not exists race text check (char_length(race) <= 200),
  add column if not exists education text check (char_length(education) <= 200),
  add column if not exists employment_status text check (char_length(employment_status) <= 200),
  add column if not exists household_income text check (char_length(household_income) <= 200),
  -- medication history
  add column if not exists medication text check (char_length(medication) <= 200),
  add column if not exists prescribed_conditions text[] check (cardinality(prescribed_conditions) <= 30),
  add column if not exists prescribed_condition_other text check (char_length(prescribed_condition_other) <= 200),
  add column if not exists time_on_medication text check (char_length(time_on_medication) <= 200),
  add column if not exists previous_taper_attempts text check (char_length(previous_taper_attempts) <= 200),
  add column if not exists current_taper_duration text check (char_length(current_taper_duration) <= 200),
  add column if not exists working_with_provider text check (char_length(working_with_provider) <= 200),
  -- how they track symptoms
  add column if not exists tracking_motivations text[] check (cardinality(tracking_motivations) <= 30),
  add column if not exists tracking_frequency text check (char_length(tracking_frequency) <= 200),
  add column if not exists tracking_items text[] check (cardinality(tracking_items) <= 30),
  add column if not exists tracking_info_included text[] check (cardinality(tracking_info_included) <= 30),
  add column if not exists tracking_tools text[] check (cardinality(tracking_tools) <= 30),
  add column if not exists tracking_other_aspects text[] check (cardinality(tracking_other_aspects) <= 30),
  add column if not exists tracking_challenges text[] check (cardinality(tracking_challenges) <= 30),
  add column if not exists tracking_info_use text[] check (cardinality(tracking_info_use) <= 30);

-- A signed-in user can only ever see or change their own row. Nothing here is
-- readable by guests or by other accounts.
alter table public.profiles enable row level security;
revoke all on public.profiles from anon;

drop policy if exists "profiles_select_own" on public.profiles;
drop policy if exists "profiles_insert_own" on public.profiles;
drop policy if exists "profiles_update_own" on public.profiles;
drop policy if exists "profiles_delete_own" on public.profiles;

create policy "profiles_select_own" on public.profiles
  for select to authenticated using (auth.uid() = user_id);
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check (auth.uid() = user_id);
create policy "profiles_update_own" on public.profiles
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "profiles_delete_own" on public.profiles
  for delete to authenticated using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 2. research view: entries + survey answers, with no account identifiers
-- ---------------------------------------------------------------------------

create schema if not exists research;
revoke all on schema research from public, anon, authenticated;

-- Secret used to turn an account ID into a stable pseudonym. Generated once.
-- DO NOT change or delete it: every participant_id would change.
create table if not exists research.config (
  key text primary key,
  value text not null
);
alter table research.config enable row level security;
revoke all on research.config from public, anon, authenticated;

insert into research.config (key, value)
values ('participant_salt', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
on conflict (key) do nothing;

-- Same first three columns as before; new columns are appended.
--
-- participant_id: a salted hash of the account ID. All entries from one account
-- share it, so a person's answers can be compared with their entries over
-- time, but it can't be traced back to the account without the secret above.
-- Guest entries have no account, so it is null.
--
-- Left out on purpose: user_id, id (also the attachment filename), notes (free
-- text isn't screened), attachment_path, status, age_verified, preferred_name,
-- prescribed_condition_other (free text), exact timestamps.
create or replace view research.entries_deidentified as
select
  row_number() over (order by e.created_at) as row_num,
  e.medications,
  date_trunc('month', e.created_at)::date as submitted_month,
  case
    when e.user_id is null then null
    else encode(
      sha256(convert_to(
        (select c.value from research.config c where c.key = 'participant_salt') || ':' || e.user_id::text,
        'UTF8'
      )),
      'hex'
    )
  end as participant_id,
  p.gender,
  p.race,
  p.education,
  p.employment_status,
  p.household_income,
  p.medication,
  p.prescribed_conditions,
  p.time_on_medication,
  p.previous_taper_attempts,
  p.current_taper_duration,
  p.working_with_provider,
  p.tracking_motivations,
  p.tracking_frequency,
  p.tracking_items,
  p.tracking_info_included,
  p.tracking_tools,
  p.tracking_other_aspects,
  p.tracking_challenges,
  p.tracking_info_use
from public.entries e
left join public.profiles p on p.user_id = e.user_id;

revoke all on research.entries_deidentified from public, anon, authenticated;
