-- Two working roles: customer (the default for every signup) and admin.
-- 'technician' stays in the enum because Postgres cannot drop an enum value in use,
-- but it no longer opens anything: every staff policy goes through is_staff().

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Admins move orders and tickets along. Totals, addresses and owners stay read-only, even for them.
revoke update on public.orders, public.service_bookings from authenticated;
grant update (status) on public.orders, public.service_bookings to authenticated;

create policy "Admins manage price and stock" on public.spare_parts
  for update to authenticated using (public.is_staff()) with check (public.is_staff());
grant update (price, stock, is_active) on public.spare_parts to authenticated;
