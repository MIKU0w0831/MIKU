create table if not exists public.health_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  record_date date not null,
  symptom text check (symptom is null or char_length(symptom) <= 80),
  note text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now()
);
create index if not exists health_records_user_date_idx on public.health_records(user_id, record_date desc);

create table if not exists public.sleep_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  device_id text not null check (char_length(device_id) <= 64),
  event_type text not null check (event_type in ('打鼾聲','咳嗽聲','喘鳴樣聲音')),
  confidence numeric(4,3) not null check (confidence between 0 and 1),
  duration_ms integer not null check (duration_ms between 0 and 655350),
  happened_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists sleep_events_user_time_idx on public.sleep_events(user_id, happened_at desc);

alter table public.health_records enable row level security;
alter table public.sleep_events enable row level security;

grant select, insert, update, delete on public.health_records, public.sleep_events to authenticated;

drop policy if exists "Users manage their own health records" on public.health_records;
create policy "Users manage their own health records" on public.health_records
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage their own sleep events" on public.sleep_events;
create policy "Users manage their own sleep events" on public.sleep_events
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Counselor accounts are provisioned by the project owner in the Supabase SQL Editor.
-- No browser role receives access to these tables; Vercel API routes verify the signed-in
-- user and use the server-only secret key for narrowly scoped reads and one-time shares.
create table if not exists public.counselor_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  created_at timestamptz not null default now()
);

create table if not exists public.data_shares (
  id uuid primary key default gen_random_uuid(),
  student_user_id uuid not null references auth.users(id) on delete cascade,
  counselor_user_id uuid not null references public.counselor_accounts(user_id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  include_health boolean not null default false,
  include_events boolean not null default false,
  share_label text check (share_label is null or char_length(share_label) <= 40),
  start_date date not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now(),
  check (include_health or include_events),
  check (expires_at <= created_at + interval '6 minutes')
);
create index if not exists data_shares_student_created_idx on public.data_shares(student_user_id, created_at desc);
create index if not exists data_shares_expiry_idx on public.data_shares(expires_at);

alter table public.counselor_accounts enable row level security;
alter table public.data_shares enable row level security;
revoke all on public.counselor_accounts, public.data_shares from anon, authenticated;
grant all on public.counselor_accounts, public.data_shares to service_role;
