-- Order lifecycle: when an order was paid, and what a cancellation gives back.

alter table public.orders add column paid_at timestamptz;

create function public.handle_order_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status = 'cancelled' and new.status <> 'cancelled' then
    -- Its stock went back on sale, so reviving it could oversell.
    raise exception 'Pesanan yang sudah dibatalkan tidak bisa diaktifkan lagi.' using errcode = 'P0001';
  end if;

  if new.status = 'paid' and new.paid_at is null then
    new.paid_at := now();
  end if;

  -- place_order reserved the stock; a cancellation before shipping gives it back.
  if new.status = 'cancelled' and old.status in ('pending', 'paid') then
    update public.spare_parts p
    set stock = p.stock + i.quantity
    from (
      select spare_part_id, sum(quantity)::integer as quantity
      from public.order_items where order_id = new.id group by spare_part_id
    ) i
    where p.id = i.spare_part_id;
  end if;
  return new;
end;
$$;

create trigger orders_status before update of status on public.orders
  for each row execute function public.handle_order_status();

