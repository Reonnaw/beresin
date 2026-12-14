\set ON_ERROR_STOP on
do $$
declare
  c1 constant uuid := '00000000-0000-0000-0000-0000000000c1';
  c2 constant uuid := '00000000-0000-0000-0000-0000000000c2';
  adm constant uuid := '00000000-0000-0000-0000-00000000000a';
  part constant uuid := '00000000-0000-0000-0000-0000000000d1';
  v_order uuid; v_order_b uuid; v_pay jsonb; v_pay2 jsonb; v_mid text; v_res text; v_n integer;
begin
  -- A. order checkout + payment lifecycle -----------------------------------
  perform t_as(c1, 'authenticated');
  v_order := public.place_order(jsonb_build_array(jsonb_build_object('spare_part_id', part, 'quantity', 2)), 'Jl. Test 1');
  perform t_reset();
  perform t_assert((select stock from public.spare_parts where id = part) = 8, 'place_order reserved 2 of 10');

  perform t_as(c2, 'authenticated');
  perform t_denied(format($q$select public.create_payment_transaction('order', %L)$q$, v_order), 'tidak ditemukan', 'another customer cannot pay my order');
  perform t_reset();

  perform t_as(c1, 'authenticated');
  v_pay := public.create_payment_transaction('order', v_order);
  v_pay2 := public.create_payment_transaction('order', v_order);
  perform t_assert((v_pay ->> 'payment_id') = (v_pay2 ->> 'payment_id'), 'second click reuses the open attempt');
  perform t_assert((v_pay ->> 'gross_amount')::int = 200000, 'amount comes from the database (2 x 100000)');
  v_mid := v_pay ->> 'midtrans_order_id';
  perform public.attach_snap_token((v_pay ->> 'payment_id')::uuid, 'tok-1', 'https://snap/redir', now() + interval '1 day');
  perform t_assert((public.create_payment_transaction('order', v_order) ->> 'snap_token') = 'tok-1', 'reused attempt carries the snap token');
  perform t_denied(format($q$select public.attach_snap_token(%L, 'evil', 'x', now())$q$, v_pay ->> 'payment_id'), 'tidak ditemukan', 'token cannot be replaced once set');
  perform t_reset();

  -- service role: signature already verified by the route; here the DB rules
  perform t_as(null, 'service_role');
  v_res := public.apply_midtrans_notification(v_mid, 'pending', 'pending', 'accept', 'qris', 'tx-1', 200000, '{"n":1}', 0, 0, 200000);
  perform t_assert(v_res = 'pending', 'pending notification applied');
  v_res := public.apply_midtrans_notification(v_mid, 'pending', 'pending', 'accept', 'qris', 'tx-1', 200000, '{"n":1}', 0, 0, 200000);
  perform t_assert(v_res = 'duplicate', 'identical pending is a duplicate');
  perform t_assert(public.apply_midtrans_notification(v_mid, 'paid', 'settlement', 'accept', 'qris', 'tx-1', 100000, '{}', 0, 0, 100000) = 'amount_mismatch', 'wrong amount is refused');
  perform t_assert(public.apply_midtrans_notification('BRS-nope', 'paid', 'settlement', 'accept', 'qris', 'x', 1, '{}', 0, 0, 1) = 'unknown_order', 'unknown order id');
  perform t_denied(format($q$select public.apply_midtrans_notification(%L, 'paid', 'settlement', 'accept', 'qris', 'tx-1', 200000, '{}', 0, 0, 1)$q$, v_mid), 'tidak sama', 'split that does not add up is rejected');
  v_res := public.apply_midtrans_notification(v_mid, 'paid', 'settlement', 'accept', 'qris', 'tx-1', 200000, '{"n":2}', 0, 0, 200000);
  perform t_assert(v_res = 'paid', 'settlement applied');
  perform t_reset();
  perform t_assert((select status::text from public.orders where id = v_order) = 'dibayar_escrow', 'order is now dibayar_escrow');
  perform t_assert((select paid_at is not null from public.orders where id = v_order), 'order paid_at stamped');
  perform t_assert((select count(*) from public.escrow_ledger where order_id = v_order) = 1, 'one ledger row');

  -- replay the same settlement many times, plus stale events
  perform t_as(null, 'service_role');
  for i in 1..5 loop
    v_res := public.apply_midtrans_notification(v_mid, 'paid', 'settlement', 'accept', 'qris', 'tx-1', 200000, '{"n":2}', 0, 0, 200000);
    perform t_assert(v_res = 'duplicate', 'replayed settlement #' || i || ' is a duplicate');
  end loop;
  perform t_assert(public.apply_midtrans_notification(v_mid, 'pending', 'pending', 'accept', 'qris', 'tx-1', 200000, '{}', 0, 0, 200000) = 'duplicate', 'late pending cannot undo a payment');
  perform t_assert(public.apply_midtrans_notification(v_mid, 'failed', 'expire', null, 'qris', 'tx-1', 200000, '{}', 0, 0, 200000) = 'duplicate', 'late expire cannot undo a payment');
  perform t_reset();
  perform t_assert((select count(*) from public.escrow_ledger where order_id = v_order) = 1, 'still exactly one ledger row');
  perform t_assert((select count(*) from public.escrow_movements m join public.escrow_ledger l on l.id = m.ledger_id where l.order_id = v_order) = 1, 'still exactly one movement');
  perform t_assert((select stock from public.spare_parts where id = part) = 8, 'stock untouched by payment replays');
  perform t_assert((select status::text from public.orders where id = v_order) = 'dibayar_escrow', 'order still dibayar_escrow');
  perform t_assert((select total_amount = 200000 and part_amount = 200000 and platform_fee = 0 and technician_amount = 0 and status = 'held' from public.escrow_ledger where order_id = v_order), 'ledger split + status held');

  -- refund/chargeback reported later is recorded, not applied
  perform t_as(null, 'service_role');
  perform t_assert(public.apply_midtrans_notification(v_mid, 'ignored', 'refund', 'accept', 'qris', 'tx-1', 200000, '{"n":9}', 0, 0, 200000) = 'recorded', 'refund notice is recorded');
  perform t_assert(public.apply_midtrans_notification(v_mid, 'ignored', 'refund', 'accept', 'qris', 'tx-1', 200000, '{"n":9}', 0, 0, 200000) = 'duplicate', 'refund notice is idempotent too');
  perform t_reset();
  perform t_assert((select status = 'held' from public.escrow_ledger where order_id = v_order), 'refund notice does not touch the ledger status');

  -- B. who may do what -------------------------------------------------------
  perform t_as(c1, 'authenticated');
  perform t_denied(format($q$select public.apply_midtrans_notification(%L, 'paid', 'settlement', 'accept', 'qris', 'x', 200000, '{}', 0, 0, 200000)$q$, v_mid), 'permission denied', 'customer cannot call the webhook function');
  perform t_denied($q$insert into public.escrow_ledger (payment_transaction_id, total_amount, platform_fee, technician_amount, part_amount) values (gen_random_uuid(), 1, 0, 0, 1)$q$, 'permission denied', 'customer cannot insert ledger rows');
  perform t_denied($q$update public.escrow_ledger set status = 'refunded'$q$, 'permission denied', 'customer cannot update the ledger');
  perform t_denied($q$select raw_webhook_payload from public.payment_transactions$q$, 'permission denied', 'raw webhook payload is not readable');
  perform t_assert((select count(*) from public.payment_transactions) = 1, 'customer reads own payment attempt');
  perform t_assert((select count(*) from public.escrow_ledger) = 0, 'customer sees no ledger rows');
  perform t_denied(format($q$select public.release_escrow((select id from public.escrow_ledger limit 1), 'full')$q$), 'admin', 'customer cannot release');
  perform t_reset();

  perform t_as(null, 'anon');
  perform t_denied($q$select * from public.payment_transactions$q$, 'permission denied', 'anon reads nothing');
  perform t_denied($q$select public.create_payment_transaction('order', gen_random_uuid())$q$, 'permission denied', 'anon cannot start a payment');
  perform t_reset();

  perform t_as(c1, 'authenticated');
  v_order_b := public.place_order(jsonb_build_array(jsonb_build_object('spare_part_id', part, 'quantity', 1)), 'Jl. Test 2');
  perform t_reset();
  perform t_as(adm, 'authenticated');
  perform t_denied(format($q$update public.orders set status = 'dibayar_escrow' where id = %L$q$, v_order_b), 'sistem pembayaran', 'even an admin cannot set dibayar_escrow by hand');
  perform t_denied(format($q$update public.orders set status = 'paid' where id = %L$q$, v_order_b), 'sistem pembayaran', 'nor the legacy paid');
  perform t_denied(format($q$update public.orders set status = 'shipped' where id = %L$q$, v_order_b), 'belum dibayar', 'an unpaid order cannot be shipped');
  perform t_assert((select count(*) from public.payment_transactions) = 1, 'admin reads all attempts');
  perform t_reset();

  -- C. fulfilment and release --------------------------------------------------
  perform t_as(adm, 'authenticated');
  perform t_denied(format($q$select public.release_escrow(%L, 'full')$q$, (select id from public.escrow_ledger where order_id = v_order)), 'diterima', 'cannot release before delivery');
  update public.orders set status = 'shipped' where id = v_order;
  update public.orders set status = 'delivered' where id = v_order;
  perform t_denied(format($q$select public.release_escrow(%L, 'partial', 100)$q$, (select id from public.escrow_ledger where order_id = v_order)), 'bagian teknisi', 'orders have no technician share to part-release');
  perform public.release_escrow((select id from public.escrow_ledger where order_id = v_order), 'full', null, 'barang diterima');
  perform t_denied(format($q$select public.release_escrow(%L, 'full')$q$, (select id from public.escrow_ledger where order_id = v_order)), 'sudah selesai', 'cannot release twice');
  perform t_denied(format($q$select public.refund_escrow(%L)$q$, (select id from public.escrow_ledger where order_id = v_order)), 'sudah selesai', 'cannot refund after full release');
  perform t_reset();
  perform t_assert((select status::text from public.escrow_ledger where order_id = v_order) = 'released_full', 'ledger released_full');
  perform t_assert((select count(*) from public.escrow_movements m join public.escrow_ledger l on l.id = m.ledger_id where l.order_id = v_order) = 2, 'held + release movements');
end $$;
