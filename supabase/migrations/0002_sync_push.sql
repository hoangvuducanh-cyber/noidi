-- Cloud sync: one row per synced item (card / day stat / setting), last-write-wins on the client timestamp.
create table if not exists public.sync_items (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('card', 'stat', 'kv')),
  id text not null,
  data jsonb,
  updated_at bigint not null,          -- client epoch ms of the change
  deleted boolean not null default false,
  server_at timestamptz not null default clock_timestamp(), -- pull cursor
  primary key (user_id, kind, id)
);
create index if not exists sync_items_pull on public.sync_items (user_id, server_at);
alter table public.sync_items enable row level security;
drop policy if exists own_items on public.sync_items;
create policy own_items on public.sync_items for select using (user_id = auth.uid());

-- Push a batch; older writes never overwrite newer ones.
create or replace function public.sync_push(items jsonb) returns int
language sql security invoker set search_path = public as $$
  with src as (
    select auth.uid() as user_id, i->>'kind' as kind, i->>'id' as id, i->'data' as data,
           (i->>'updated_at')::bigint as updated_at, coalesce((i->>'deleted')::boolean, false) as deleted
    from jsonb_array_elements(items) i
  ), up as (
    insert into sync_items as s (user_id, kind, id, data, updated_at, deleted, server_at)
    select user_id, kind, id, data, updated_at, deleted, clock_timestamp() from src where user_id is not null
    on conflict (user_id, kind, id) do update
      set data = excluded.data, updated_at = excluded.updated_at, deleted = excluded.deleted, server_at = clock_timestamp()
      where excluded.updated_at >= s.updated_at
    returning 1
  ) select count(*)::int from up;
$$;
-- Writes only through sync_push (runs as the caller, so user_id = auth.uid()).
drop policy if exists own_insert on public.sync_items;
drop policy if exists own_update on public.sync_items;
create policy own_insert on public.sync_items for insert with check (user_id = auth.uid());
create policy own_update on public.sync_items for update using (user_id = auth.uid()) with check (user_id = auth.uid());
grant execute on function public.sync_push(jsonb) to authenticated;

-- Web Push subscriptions + what the reminder cron needs to know (kept fresh by the client on every sync).
create table if not exists public.push_subs (
  endpoint text primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  p256dh text not null,
  auth text not null,
  tz_offset int not null default 420,      -- minutes east of UTC (Vietnam = 420)
  remind_at text not null default '20:00', -- daily streak reminder, local HH:MM
  next_due bigint,                         -- epoch ms of the next golden time
  due_count int not null default 0,        -- cards due by then
  last_study_day text,                     -- local YYYY-MM-DD of last XP
  last_golden_sent bigint,
  last_daily_sent text,
  updated_at timestamptz not null default now()
);
alter table public.push_subs enable row level security;
drop policy if exists own_subs on public.push_subs;
create policy own_subs on public.push_subs for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- This project does not grant table privileges by default.
grant select, insert, update on public.sync_items to authenticated;
grant select, insert, update, delete on public.push_subs to authenticated;
grant all on public.sync_items, public.push_subs to service_role;

revoke truncate, trigger, references on public.sync_items, public.push_subs, public.ai_usage from anon, authenticated;
