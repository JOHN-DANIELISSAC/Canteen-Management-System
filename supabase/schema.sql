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

-- ============================================================================
-- Accounts: students and staff create their own account; admins are set up
-- once. Passwords are stored as bcrypt hashes. The table itself is closed to
-- the browser (RLS on, no policies); the app only talks to it through the
-- functions below, which never return a password hash.
-- ============================================================================
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.accounts (
  id          text primary key,                 -- register number / staff ID / admin ID (upper case)
  role        text not null check (role in ('student', 'staff', 'admin')),
  name        text not null,
  mobile      text not null,
  department  text,
  pass_hash   text not null,
  created_at  timestamptz not null default now()
);
create unique index if not exists accounts_role_mobile_idx on public.accounts (role, mobile);
alter table public.accounts enable row level security;

create or replace function public.register_account(p_id text, p_role text, p_name text, p_mobile text, p_department text, p_password text)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare v_id text := upper(trim(p_id));
begin
  if p_role not in ('student', 'staff') then raise exception 'Only student and staff accounts can be created here.'; end if;
  if length(v_id) < 3 then raise exception 'Please enter a valid ID.'; end if;
  if length(trim(coalesce(p_name, ''))) < 2 then raise exception 'Please enter your full name.'; end if;
  if p_mobile !~ '^[6-9][0-9]{9}$' then raise exception 'Enter a valid 10-digit mobile number.'; end if;
  if length(coalesce(p_password, '')) < 6 then raise exception 'Password must be at least 6 characters.'; end if;
  if exists (select 1 from public.accounts where id = v_id) then raise exception 'An account with this ID already exists. Please sign in.'; end if;
  if exists (select 1 from public.accounts where role = p_role and mobile = p_mobile) then raise exception 'This mobile number is already registered.'; end if;
  insert into public.accounts (id, role, name, mobile, department, pass_hash)
  values (v_id, p_role, trim(p_name), p_mobile, nullif(trim(coalesce(p_department, '')), ''), crypt(p_password, gen_salt('bf')));
  return json_build_object('id', v_id, 'role', p_role, 'name', trim(p_name), 'mobile', p_mobile, 'department', nullif(trim(coalesce(p_department, '')), ''));
end $$;

create or replace function public.login_account(p_login text, p_role text, p_password text)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare a public.accounts;
begin
  select * into a from public.accounts
   where role = p_role and (id = upper(trim(p_login)) or mobile = trim(p_login))
   limit 1;
  if a.id is null or a.pass_hash <> crypt(p_password, a.pass_hash) then
    raise exception 'Wrong ID / mobile number or password.';
  end if;
  return json_build_object('id', a.id, 'role', a.role, 'name', a.name, 'mobile', a.mobile, 'department', a.department);
end $$;

create or replace function public.admin_exists()
returns boolean
language sql
security definer
set search_path = public
as $$ select exists (select 1 from public.accounts where role = 'admin'); $$;

-- Works only while no admin exists: the first person to set up becomes admin.
create or replace function public.setup_first_admin(p_id text, p_name text, p_mobile text, p_password text)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if exists (select 1 from public.accounts where role = 'admin') then raise exception 'An admin account already exists. Please sign in.'; end if;
  if p_mobile !~ '^[6-9][0-9]{9}$' then raise exception 'Enter a valid 10-digit mobile number.'; end if;
  if length(coalesce(p_password, '')) < 8 then raise exception 'Admin password must be at least 8 characters.'; end if;
  insert into public.accounts (id, role, name, mobile, pass_hash)
  values (upper(trim(p_id)), 'admin', trim(p_name), p_mobile, crypt(p_password, gen_salt('bf')));
  return json_build_object('id', upper(trim(p_id)), 'role', 'admin', 'name', trim(p_name), 'mobile', p_mobile);
end $$;

-- Lists accounts for the admin panel (no password hashes). Needs a valid
-- admin ID and password, so student mobile numbers are never public.
drop function if exists public.list_accounts();
create or replace function public.list_accounts(p_admin_id text, p_password text)
returns table (id text, role text, name text, mobile text, department text, created_at timestamptz)
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not exists (select 1 from public.accounts a where a.role = 'admin' and a.id = upper(trim(p_admin_id)) and a.pass_hash = crypt(p_password, a.pass_hash)) then
    raise exception 'Admin sign-in required.';
  end if;
  return query select a.id, a.role, a.name, a.mobile, a.department, a.created_at from public.accounts a order by a.created_at desc;
end $$;

revoke all on public.accounts from anon, authenticated;
grant execute on function public.register_account(text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.login_account(text, text, text) to anon, authenticated;
grant execute on function public.admin_exists() to anon, authenticated;
grant execute on function public.setup_first_admin(text, text, text, text) to anon, authenticated;
grant execute on function public.list_accounts(text, text) to anon, authenticated;
