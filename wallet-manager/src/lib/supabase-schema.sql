-- LKR Wallet Manager — Supabase schema
-- Run this in the Supabase SQL Editor (Dashboard → SQL → New query).
-- Every row is scoped to the signed-in user with Row Level Security.

-- ============ Tables ============

create table if not exists public.transactions (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date text not null default '',
  type text not null default 'EXPENSE',
  amount double precision not null default 0,
  category text not null default 'Other',
  "paymentMethod" text not null default 'CASH',
  "friendId" text,
  "occasionId" text,
  note text not null default '',
  denominations jsonb not null default '{}'::jsonb,
  "createdAt" bigint not null default 0,
  "updatedAt" bigint not null default 0,
  "deletedAt" bigint not null default 0,
  "syncedAt" bigint not null default 0,
  primary key (user_id, id)
);

create table if not exists public.friends (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null default '',
  phone text,
  "avatarUrl" text,
  "createdAt" bigint not null default 0,
  "updatedAt" bigint not null default 0,
  "deletedAt" bigint not null default 0,
  "syncedAt" bigint not null default 0,
  primary key (user_id, id)
);

create table if not exists public.occasions (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null default '',
  date text not null default '',
  "memberIds" jsonb not null default '[]'::jsonb,
  "createdAt" bigint not null default 0,
  "updatedAt" bigint not null default 0,
  "deletedAt" bigint not null default 0,
  "syncedAt" bigint not null default 0,
  primary key (user_id, id)
);

create table if not exists public."occasionExpenses" (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  "occasionId" text not null default '',
  "paidBy" text not null default 'USER',
  amount double precision not null default 0,
  "splitAmong" jsonb not null default '[]'::jsonb,
  "customSplits" jsonb,
  description text not null default '',
  date text not null default '',
  "createdAt" bigint not null default 0,
  "updatedAt" bigint not null default 0,
  "deletedAt" bigint not null default 0,
  "syncedAt" bigint not null default 0,
  primary key (user_id, id)
);

create table if not exists public.prepayments (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  "occasionId" text not null default '',
  "friendId" text not null default '',
  amount double precision not null default 0,
  date text not null default '',
  note text not null default '',
  "createdAt" bigint not null default 0,
  "updatedAt" bigint not null default 0,
  "deletedAt" bigint not null default 0,
  "syncedAt" bigint not null default 0,
  primary key (user_id, id)
);

create table if not exists public.loans (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  "friendId" text not null default '',
  direction text not null default 'given',
  amount double precision not null default 0,
  "repaidAmount" double precision not null default 0,
  date text not null default '',
  "occasionId" text,
  note text not null default '',
  "createdAt" bigint not null default 0,
  "updatedAt" bigint not null default 0,
  "deletedAt" bigint not null default 0,
  "syncedAt" bigint not null default 0,
  primary key (user_id, id)
);

create table if not exists public.assets (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null default '',
  type text not null default 'other',
  value double precision not null default 0,
  institution text,
  note text,
  "createdAt" bigint not null default 0,
  "updatedAt" bigint not null default 0,
  "deletedAt" bigint not null default 0,
  "syncedAt" bigint not null default 0,
  primary key (user_id, id)
);

create table if not exists public."pocketInventory" (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  denomination bigint not null,
  count bigint not null default 0,
  primary key (user_id, denomination)
);

create table if not exists public.settings (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  key text not null,
  value text not null default '',
  "updatedAt" bigint not null default 0,
  primary key (user_id, key)
);

-- ============ Privileges ============
-- RLS decides which rows a user sees; these grants let the signed-in role
-- reach the tables at all (the API role is `authenticated`).

grant usage on schema public to authenticated;

grant select, insert, update, delete on public.transactions to authenticated;
grant select, insert, update, delete on public.friends to authenticated;
grant select, insert, update, delete on public.occasions to authenticated;
grant select, insert, update, delete on public."occasionExpenses" to authenticated;
grant select, insert, update, delete on public.prepayments to authenticated;
grant select, insert, update, delete on public.loans to authenticated;
grant select, insert, update, delete on public.assets to authenticated;
grant select, insert, update, delete on public."pocketInventory" to authenticated;
grant select, insert, update, delete on public.settings to authenticated;

-- ============ Row Level Security ============

alter table public.transactions enable row level security;
alter table public.friends enable row level security;
alter table public.occasions enable row level security;
alter table public."occasionExpenses" enable row level security;
alter table public.prepayments enable row level security;
alter table public.loans enable row level security;
alter table public.assets enable row level security;
alter table public."pocketInventory" enable row level security;
alter table public.settings enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array[
    'transactions', 'friends', 'occasions', '"occasionExpenses"', 'prepayments',
    'loans', 'assets', '"pocketInventory"', 'settings'
  ]
  loop
    execute format('drop policy if exists "Users manage their own rows" on public.%s', t);
    execute format(
      'create policy "Users manage their own rows" on public.%s for all using (auth.uid() = user_id) with check (auth.uid() = user_id)',
      t
    );
  end loop;
end $$;
