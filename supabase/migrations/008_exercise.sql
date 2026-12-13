-- Planorama: Exercise tab (a numbered plan of 50 workouts, logged one at a time).
-- Paste into Supabase > SQL Editor > New query, then click Run. Safe to run more than once.
-- ADDITIVE ONLY: creates two new tables; changes nothing that already exists.
--
-- exercise_logs   one row per workout you do. status 'draft' = in progress (saved as you type),
--                 'done' = finished. entries holds what you entered for each part (sets, miles, ...).
--                 goal_log_id = the Goals log that carries this workout's minutes.
-- exercise_state  one row per person: the order of the plan (Skip moves a workout to the end)
--                 and the goal that workout minutes count toward.

create table if not exists public.exercise_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  workout_no integer not null check (workout_no >= 1),
  status text not null default 'draft' check (status in ('draft', 'done')),
  date date not null default current_date,
  minutes numeric check (minutes is null or minutes >= 0),
  calories numeric check (calories is null or calories >= 0),
  feeling smallint check (feeling is null or feeling between 1 and 5),
  note text not null default '',
  entries jsonb not null default '{}'::jsonb,
  goal_log_id uuid references public.logs (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists exercise_logs_user_idx on public.exercise_logs (user_id, date);

create table if not exists public.exercise_state (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  workout_order integer[],
  goal_id uuid references public.goals (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
declare
  t text;
begin
  foreach t in array array['exercise_logs', 'exercise_state'] loop
    execute format('alter table public.%I enable row level security', t);
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = 'Own rows only') then
      execute format(
        'create policy "Own rows only" on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())',
        t
      );
    end if;
    if not exists (
      select 1 from pg_trigger
      where tgname = 'planorama_touch_updated_at' and tgrelid = format('public.%I', t)::regclass
    ) then
      execute format(
        'create trigger planorama_touch_updated_at before update on public.%I for each row execute function public.planorama_touch_updated_at()',
        t
      );
    end if;
  end loop;
end;
$$;
