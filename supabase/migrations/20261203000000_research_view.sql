-- De-identified view for research use. Lives in its own schema so PostgREST
-- (the public REST API) never exposes it, and nothing here is granted to
-- anon/authenticated. Only postgres / the dashboard / service_role can read it.
--
-- Deliberately left out:
--   user_id          -- links a row to an account
--   id               -- also the filename in the entry-attachments bucket
--                       (<user id>/<entry id>.<ext>), so it would re-link rows
--   notes            -- free text is not screened for names/locations/providers
--   attachment_path, ip_hash, status
-- created_at is coarsened to the month.
--
-- It reads public.entries live, so a user deleting an entry removes it from
-- future exports automatically.

create schema if not exists research;
revoke all on schema research from public, anon, authenticated;

create or replace view research.entries_deidentified as
select
  row_number() over (order by e.created_at) as row_num,
  e.medications,
  date_trunc('month', e.created_at)::date as submitted_month
from public.entries e;

revoke all on research.entries_deidentified from public, anon, authenticated;
