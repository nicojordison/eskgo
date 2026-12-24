alter table public.transactions add column category_label text, add column payment_source text, add column payment_method text;
create schema if not exists eskgo_internal;
create table public.expense_history (
  id bigint generated always as identity primary key,
  transaction_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null check (action in ('created','edited','deleted')),
  recorded_at timestamptz not null default now(),
  snapshot jsonb not null
);
alter table public.expense_history enable row level security;
revoke all on public.expense_history from public, anon, authenticated;
grant select on public.expense_history to authenticated;
create policy expense_history_read on public.expense_history for select to authenticated using (user_id = (select auth.uid()));
create index expense_history_owner_idx on public.expense_history(user_id,id desc);
create function eskgo_internal.record_expense_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare item public.transactions;
begin
  if tg_op = 'DELETE' then item := old; else item := new; end if;
  if exists (select 1 from auth.users where id=item.user_id) then
    insert into public.expense_history(transaction_id,user_id,action,snapshot)
    values(item.id,item.user_id,case tg_op when 'INSERT' then 'created' when 'UPDATE' then 'edited' else 'deleted' end,to_jsonb(item));
  end if;
  return null;
end;
$$;
revoke all on function eskgo_internal.record_expense_change() from public, anon, authenticated;
create trigger record_expense_change after insert or update or delete on public.transactions for each row execute function eskgo_internal.record_expense_change();
