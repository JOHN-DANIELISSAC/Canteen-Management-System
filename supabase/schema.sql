-- ============================================================================
-- VCW Smart Canteen — Supabase schema
-- Run once in Supabase Dashboard → SQL Editor → New query → Run.
-- Safe to re-run.
-- ============================================================================

-- Orders: one row per token. The full order (items, history, payment) is kept
-- in `data`; the other columns are copies for filtering and reports.
create table if not exists public.orders (
  id          text primary key,
  canteen     text not null check (canteen in ('annapoorna', 'kaveri', 'madhuram')),
  category    text not null check (category in ('breakfast', 'lunch', 'snacks')),
  status      text not null check (status in ('placed', 'preparing', 'ready', 'collected', 'cancelled')),
  student_id  text not null,
  total       numeric(10, 2) not null default 0,
  created_ms  bigint not null,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists orders_created_ms_idx on public.orders (created_ms desc);
create index if not exists orders_canteen_status_idx on public.orders (canteen, status);
create index if not exists orders_student_idx on public.orders (student_id);

-- Admin edits to the menu: price and sold-out switch per dish.
create table if not exists public.menu_overrides (
  item_id    text primary key,
  price      numeric(10, 2),
  available  boolean,
  updated_at timestamptz not null default now()
);

-- Daily token counters per canteen (AN-101, KV-102 …), handed out atomically.
create table if not exists public.token_counters (
  day     date not null,
  canteen text not null,
  last    integer not null default 100,
  primary key (day, canteen)
);

create or replace function public.next_token(p_canteen text, p_day date)
returns integer
language sql
security definer
set search_path = public
as $$
  insert into public.token_counters (day, canteen, last) values (p_day, p_canteen, 101)
  on conflict (day, canteen) do update set last = token_counters.last + 1
  returning last;
$$;
grant execute on function public.next_token(text, date) to anon, authenticated;

-- ── Row Level Security ──────────────────────────────────────────────────────
-- DEMO POLICIES: the app signs people in with college IDs on the page itself
-- (no Supabase Auth yet), so the browser key may read and write orders and
-- menu changes. Before real use, switch logins to Supabase Auth and tighten
-- these to: students see/insert their own orders, staff update their canteen,
-- admins everything.
alter table public.orders enable row level security;
alter table public.menu_overrides enable row level security;
alter table public.token_counters enable row level security;

drop policy if exists "demo read orders" on public.orders;
drop policy if exists "demo insert orders" on public.orders;
drop policy if exists "demo update orders" on public.orders;
create policy "demo read orders"   on public.orders for select to anon, authenticated using (true);
create policy "demo insert orders" on public.orders for insert to anon, authenticated with check (true);
create policy "demo update orders" on public.orders for update to anon, authenticated using (true) with check (true);

drop policy if exists "demo read menu" on public.menu_overrides;
drop policy if exists "demo write menu" on public.menu_overrides;
drop policy if exists "demo update menu" on public.menu_overrides;
create policy "demo read menu"   on public.menu_overrides for select to anon, authenticated using (true);
create policy "demo write menu"  on public.menu_overrides for insert to anon, authenticated with check (true);
create policy "demo update menu" on public.menu_overrides for update to anon, authenticated using (true) with check (true);

-- ── Realtime: push order and menu changes to every open screen ──────────────
do $$
begin
  begin alter publication supabase_realtime add table public.orders; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.menu_overrides; exception when duplicate_object then null; end;
end $$;
