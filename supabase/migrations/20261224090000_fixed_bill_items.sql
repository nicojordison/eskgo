create table if not exists public.fixed_bill_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  item_type text not null check (item_type in ('bill','income')),
  name text not null check (length(trim(name)) between 1 and 120),
  due_day smallint not null check (due_day between 1 and 31),
  group_number smallint check (group_number in (1,2)),
  year smallint not null check (year between 2000 and 2200),
  month smallint not null check (month between 1 and 12),
  amount numeric(14,2) not null check (amount >= 0),
  paid_at timestamptz,
  transaction_id uuid references public.transactions(id) on delete set null,
  series_id uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint fixed_bill_group_type check (
    (item_type = 'bill' and group_number is not null) or
    (item_type = 'income' and group_number is null)
  )
);
create unique index if not exists fixed_bill_items_series_month_unique
  on public.fixed_bill_items(user_id, series_id, year, month);
create index if not exists fixed_bill_items_owner_year_month_idx
  on public.fixed_bill_items(user_id, year, month);
create index if not exists fixed_bill_items_transaction_id_idx
  on public.fixed_bill_items(transaction_id) where transaction_id is not null;
alter table public.fixed_bill_items enable row level security;
create policy fixed_bill_items_select_own on public.fixed_bill_items
  for select to authenticated using ((select auth.uid()) = user_id);
create policy fixed_bill_items_insert_own on public.fixed_bill_items
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy fixed_bill_items_update_own on public.fixed_bill_items
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy fixed_bill_items_delete_own on public.fixed_bill_items
  for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.fixed_bill_items to authenticated;
