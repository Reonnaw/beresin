-- How many of each part have sold, for the homepage recommendations. order_items stay private
-- (RLS: owner or staff), so visitors get only this per-part total, never who bought what.
-- Unpaid and cancelled orders are not sales.

create function public.part_sales()
returns table (spare_part_id uuid, sold integer)
language sql
stable
security definer
set search_path = ''
as $$
  select i.spare_part_id, sum(i.quantity)::integer
  from public.order_items i
  join public.orders o on o.id = i.order_id
  where o.status not in ('pending', 'cancelled')
  group by i.spare_part_id;
$$;

revoke execute on function public.part_sales() from public;
grant execute on function public.part_sales() to anon, authenticated;
