-- Stores each account's birth YEAR on the profile (never the full date of
-- birth), and exposes it in the de-identified research view so age can be
-- accounted for when comparing background with entries over time.
--
-- Safe to re-run. Requires 20261204000000_profile_survey.sql to have been run
-- first (it creates the research schema and its config table).

alter table public.profiles
  add column if not exists birth_year smallint check (birth_year between 1900 and 2100);

-- Same columns as before, in the same order; birth_year is appended at the end.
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
  p.tracking_info_use,
  p.birth_year
from public.entries e
left join public.profiles p on p.user_id = e.user_id;

revoke all on research.entries_deidentified from public, anon, authenticated;
