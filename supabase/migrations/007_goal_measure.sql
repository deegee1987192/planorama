-- Planorama: goals measured by Time or Count, with weekly and overall targets (ring cards).
-- Paste into Supabase > SQL Editor > New query, then click Run. Safe to run more than once.
-- ADDITIVE ONLY: adds three columns; changes no existing rows.
--
-- measure        'time' (minutes) or 'count' (each log counts 1). Empty = worked out from the goal's steps.
-- weekly_target  minutes a week (time) or times a week (count). Empty = worked out from the goal's steps.
-- total_target   minutes or times for the whole goal. Empty = the inner ring shows signposts reached.
alter table public.goals add column if not exists measure text check (measure is null or measure in ('time', 'count'));
alter table public.goals add column if not exists weekly_target numeric check (weekly_target is null or weekly_target >= 0);
alter table public.goals add column if not exists total_target numeric check (total_target is null or total_target >= 0);
