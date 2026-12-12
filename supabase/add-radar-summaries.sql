create table if not exists public.radar_sleep_summaries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  device_id text not null check (char_length(device_id) <= 64),
  sleep_state text check (sleep_state is null or char_length(sleep_state) <= 24),
  respiration_rate smallint check (respiration_rate is null or respiration_rate between 0 and 100),
  movement_state text check (movement_state is null or char_length(movement_state) <= 24),
  movement_range smallint check (movement_range is null or movement_range between 0 and 100),
  sleep_quality_score smallint check (sleep_quality_score is null or sleep_quality_score between 0 and 100),
  out_of_bed_minutes smallint check (out_of_bed_minutes is null or out_of_bed_minutes between 0 and 1440),
  out_of_bed_count smallint check (out_of_bed_count is null or out_of_bed_count between 0 and 1000),
  turnover_count smallint check (turnover_count is null or turnover_count between 0 and 1000),
  happened_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists radar_sleep_summaries_user_time_idx on public.radar_sleep_summaries(user_id, happened_at desc);
alter table public.radar_sleep_summaries enable row level security;
grant select, insert, delete on public.radar_sleep_summaries to authenticated;
drop policy if exists "Users manage their own radar summaries" on public.radar_sleep_summaries;
create policy "Users manage their own radar summaries" on public.radar_sleep_summaries
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
