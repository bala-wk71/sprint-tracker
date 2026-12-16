-- Daily vitals from a watch: steps, heart rate, sleep, SpO2, active energy.
--
-- One row per day. The numbers are the watch app's day totals, so logging
-- again later in the day (or Claude logging them through the MCP endpoint)
-- corrects the day rather than adding a second row. Columns are all optional:
-- some watches don't write every metric to Health Connect.

create table if not exists public.daily_vitals (
  id                  uuid primary key default gen_random_uuid(),
  owner_id            uuid not null references public.users(id) on delete cascade,
  log_date            date not null,
  steps               integer check (steps between 0 and 200000),
  resting_hr          smallint check (resting_hr between 20 and 250),
  avg_hr              smallint check (avg_hr between 20 and 250),
  max_hr              smallint check (max_hr between 20 and 250),
  sleep_minutes       smallint check (sleep_minutes between 0 and 1440),
  spo2_pct            numeric(4, 1) check (spo2_pct between 50 and 100),
  active_kcal         integer check (active_kcal between 0 and 20000),
  distance_km         numeric(6, 2) check (distance_km between 0 and 1000),
  stress              smallint check (stress between 0 and 100),
  notes               text,
  source              text not null default 'manual' check (source in ('manual', 'mcp', 'import')),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint daily_vitals_owner_date_unique unique (owner_id, log_date)
);

create index if not exists daily_vitals_owner_date_idx on public.daily_vitals (owner_id, log_date desc);

drop trigger if exists daily_vitals_set_updated_at on public.daily_vitals;
create trigger daily_vitals_set_updated_at
before update on public.daily_vitals
for each row execute function public.set_updated_at();

alter table public.daily_vitals enable row level security;

create policy "owner_all_daily_vitals" on public.daily_vitals
  for all using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
