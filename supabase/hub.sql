-- Hub features (Dec 2026): calendar links, flight + price tracking. Applied as migration "hub".
-- Calendar links are secrets (whoever has one can read that calendar): own-row access only, never in app_state or the repo.
create table if not exists public.calendar_sources (
  user_id uuid not null references auth.users(id) on delete cascade,
  slot text not null check (slot in ('personal','personal2','personal3','personal4','uni','work')),
  url text not null check (url like 'https://%'),
  updated_at timestamptz not null default now(),
  primary key (user_id, slot)
);
alter table public.calendar_sources enable row level security;
create policy "own calendars" on public.calendar_sources
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- latest check per flight destination / product
create table if not exists public.watch_state (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('flight','price')),
  item_id text not null,
  status text not null,
  data jsonb not null default '{}'::jsonb,
  checked_at timestamptz not null default now(),
  primary key (user_id, kind, item_id)
);
alter table public.watch_state enable row level security;
create policy "read own checks" on public.watch_state for select using (auth.uid() = user_id);

-- one price per item and day
create table if not exists public.watch_points (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('flight','price')),
  item_id text not null,
  date date not null,
  price numeric not null,
  primary key (user_id, kind, item_id, date)
);
alter table public.watch_points enable row level security;
create policy "read own prices" on public.watch_points for select using (auth.uid() = user_id);

-- Sundays 16:00–18:50 UTC every 10 min; each call checks a few items that are due, so nothing times out
select cron.schedule('hub-weekly', '*/10 16-18 * * 0', $$
  select net.http_post(
    url := 'https://lsnmenyymqvzcclqqvph.supabase.co/functions/v1/hub',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-key', (select value from public.push_secrets where name = 'cron_key')),
    body := '{}'::jsonb,
    timeout_milliseconds := 140000
  );
$$);
