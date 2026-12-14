\set ON_ERROR_STOP on
do $$
declare
  c1 constant uuid := '00000000-0000-0000-0000-0000000000c1';
  adm constant uuid := '00000000-0000-0000-0000-00000000000a';
  part constant uuid := '00000000-0000-0000-0000-0000000000d1';
  v_order uuid; v_pay jsonb; v_mid text; v_stock0 integer; v_ledger uuid;
begin
  select stock into v_stock0 from public.spare_parts where id = part;
  perform t_as(c1, 'authenticated');
  v_order := public.place_order(jsonb_build_array(jsonb_build_object('spare_part_id', part, 'quantity', 1)), 'Jl. Test 9');
  v_pay := public.create_payment_transaction('order', v_order);
  v_mid := v_pay ->> 'midtrans_order_id';
  perform t_reset();
  perform t_as(null, 'service_role');
  perform t_assert(public.apply_midtrans_notification(v_mid, 'paid', 'settlement', 'accept', 'qris', 'tx-c', 100000, '{}', 0, 0, 100000) = 'paid', 'paid');
  perform t_reset();
  select id into v_ledger from public.escrow_ledger where order_id = v_order;
  perform t_assert((select stock from public.spare_parts where id = part) = v_stock0 - 1, 'stock is held while escrowed');

  perform t_as(adm, 'authenticated');
  perform t_denied(format($q$update public.orders set status = 'cancelled' where id = %L$q$, v_order), 'escrow', 'admin cannot cancel an escrowed order with a plain update');
  perform t_reset();
  perform t_assert((select status::text from public.orders where id = v_order) = 'dibayar_escrow', 'order still dibayar_escrow');
  perform t_assert((select stock from public.spare_parts where id = part) = v_stock0 - 1, 'stock untouched by the refused cancel');

  perform t_as(adm, 'authenticated');
  perform public.refund_escrow(v_ledger, 'uji');
  perform t_reset();
  perform t_assert((select status::text from public.orders where id = v_order) = 'cancelled', 'refund_escrow cancels the order');
  perform t_assert((select stock from public.spare_parts where id = part) = v_stock0, 'refund_escrow restores stock exactly once');
  perform t_assert((select status::text from public.escrow_ledger where id = v_ledger) = 'refunded', 'ledger refunded');
end $$;
