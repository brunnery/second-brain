-- Push reminders (applied as migration "push_reminders"). Secrets are inserted separately, never committed.
create extension if not exists pg_net;
create extension if not exists pg_cron;

create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  device text,
  created_at timestamptz not null default now(),
  last_ok timestamptz
);
alter table public.push_subscriptions enable row level security;
create policy "own subscriptions" on public.push_subscriptions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- what was sent today per rule (server only)
create table if not exists public.push_log (
  user_id uuid not null references auth.users(id) on delete cascade,
  rule text not null,
  date text not null,
  last_min int not null,
  count int not null default 1,
  primary key (user_id, rule)
);
alter table public.push_log enable row level security;

-- VAPID private key, subject, cron key (server only, no policies = no client access)
create table if not exists public.push_secrets (name text primary key, value text not null);
alter table public.push_secrets enable row level security;

-- every 5 minutes: ask the edge function to check reminders
select cron.schedule('push-reminders', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://lsnmenyymqvzcclqqvph.supabase.co/functions/v1/push',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-key', (select value from public.push_secrets where name = 'cron_key')),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
$$);
