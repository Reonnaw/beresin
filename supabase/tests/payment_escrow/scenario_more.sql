\set ON_ERROR_STOP on
do $$
declare
  c1 constant uuid := '00000000-0000-0000-0000-0000000000c1';
  c2 constant uuid := '00000000-0000-0000-0000-0000000000c2';
  adm constant uuid := '00000000-0000-0000-0000-00000000000a';
  t1 constant uuid := '00000000-0000-0000-0000-0000000000b1';
  t2 constant uuid := '00000000-0000-0000-0000-0000000000b2';
  part constant uuid := '00000000-0000-0000-0000-0000000000d1';
  issue constant uuid := '00000000-0000-0000-0000-0000000000e1';
  v_order uuid; v_pay jsonb; v_mid text; v_stock0 integer; v_ledger uuid;
  v_b1 uuid; v_b2 uuid; v_b3 uuid; v_b4 uuid; v_bal jsonb; v_payout uuid;
begin
  -- D. expiry gives the stock back exactly once; late money needs a refund ---------
  select stock into v_stock0 from public.spare_parts where id = part;
  perform t_as(c1, 'authenticated');
  v_order := public.place_order(jsonb_build_array(jsonb_build_object('spare_part_id', part, 'quantity', 3)), 'Jl. Expire');
  v_pay := public.create_payment_transaction('order', v_order);
  perform t_reset();
  v_mid := v_pay ->> 'midtrans_order_id';
  perform t_assert((select stock from public.spare_parts where id = part) = v_stock0 - 3, 'stock reserved for the new order');
  perform t_as(null, 'service_role');
  perform t_assert(public.apply_midtrans_notification(v_mid, 'failed', 'expire', null, 'qris', 't', 300000, '{}', 0, 0, 300000) = 'failed', 'expire applied');
  for i in 1..3 loop
    perform t_assert(public.apply_midtrans_notification(v_mid, 'failed', 'expire', null, 'qris', 't', 300000, '{}', 0, 0, 300000) = 'duplicate', 'expire replay #' || i);
  end loop;
  perform t_assert(public.apply_midtrans_notification(v_mid, 'pending', 'pending', null, 'qris', 't', 300000, '{}', 0, 0, 300000) = 'duplicate', 'pending after expire is stale');
  perform t_reset();
  perform t_assert((select status::text from public.orders where id = v_order) = 'cancelled', 'expired order is cancelled');
  perform t_assert((select stock from public.spare_parts where id = part) = v_stock0, 'stock returned exactly once');

  -- the customer can still start over? no: the order is cancelled
  perform t_as(c1, 'authenticated');
  perform t_denied(format($q$select public.create_payment_transaction('order', %L)$q$, v_order), 'tidak sedang menunggu', 'a cancelled order cannot be paid');
  perform t_reset();

  -- money that arrives after the cancellation is kept and flagged
  perform t_as(null, 'service_role');
  perform t_assert(public.apply_midtrans_notification(v_mid, 'paid', 'settlement', 'accept', 'qris', 't', 300000, '{}', 0, 0, 300000) = 'paid', 'late settlement is still recorded');
  perform t_reset();
  perform t_assert((select status::text from public.orders where id = v_order) = 'cancelled', 'late settlement does not revive the order');
  perform t_assert((select stock from public.spare_parts where id = part) = v_stock0, 'late settlement does not touch stock');
  select id into v_ledger from public.escrow_ledger where order_id = v_order;
  perform t_assert((select needs_refund and status = 'held' from public.escrow_ledger where id = v_ledger), 'ledger flagged needs_refund');
  perform t_as(adm, 'authenticated');
  perform t_denied(format($q$select public.release_escrow(%L, 'full')$q$, v_ledger), 'hanya refund', 'flagged money cannot be released');
  perform public.refund_escrow(v_ledger, 'dana terlambat');
  perform t_reset();
  perform t_assert((select status = 'refunded' and refunded_amount = 300000 and not needs_refund from public.escrow_ledger where id = v_ledger), 'late money refunded in full');
  perform t_assert((select stock from public.spare_parts where id = part) = v_stock0, 'refund of flagged money leaves stock alone');

  -- E. refund of a live paid order cancels it and returns its stock -----------------
  select stock into v_stock0 from public.spare_parts where id = part;
  perform t_as(c1, 'authenticated');
  v_order := public.place_order(jsonb_build_array(jsonb_build_object('spare_part_id', part, 'quantity', 1)), 'Jl. Refund');
  v_pay := public.create_payment_transaction('order', v_order);
  perform t_reset();
  perform t_as(null, 'service_role');
  perform public.apply_midtrans_notification(v_pay ->> 'midtrans_order_id', 'paid', 'settlement', 'accept', 'gopay', 't', 100000, '{}', 0, 0, 100000);
  perform t_reset();
  perform t_as(adm, 'authenticated');
  perform public.refund_escrow((select id from public.escrow_ledger where order_id = v_order));
  perform t_reset();
  perform t_assert((select status::text from public.orders where id = v_order) = 'cancelled', 'refund cancelled the live order');
  perform t_assert((select stock from public.spare_parts where id = part) = v_stock0, 'its stock came back once (reserved 1, returned 1)');

  -- F. bookings, technicians, release and payouts ------------------------------------
  perform t_as(c1, 'authenticated');
  insert into public.service_bookings (user_id, service_type, scheduled_at, diagnosis)
    values (c1, 'drop_off', now() + interval '2 days', jsonb_build_object('findings', jsonb_build_array(jsonb_build_object('issueId', issue)))) returning id into v_b1;
  insert into public.service_bookings (user_id, service_type, scheduled_at, diagnosis)
    values (c1, 'drop_off', now() + interval '3 days', jsonb_build_object('findings', jsonb_build_array(jsonb_build_object('issueId', issue)))) returning id into v_b2;
  insert into public.service_bookings (user_id, service_type, scheduled_at, diagnosis)
    values (c1, 'drop_off', now() + interval '4 days', '{}') returning id into v_b3;
  perform t_denied(format($q$select public.create_payment_transaction('booking', %L)$q$, v_b1), 'belum bisa dibayar', 'a pending ticket cannot be paid');
  perform t_reset();
  perform t_assert((select estimated_cost from public.service_bookings where id = v_b1) = 150000, 'quote is the upper bound (150000)');
  perform t_assert((select estimated_cost is null from public.service_bookings where id = v_b3), 'ticket without findings has no quote');

  perform t_as(adm, 'authenticated');
  perform t_denied(format($q$update public.service_bookings set technician_id = %L where id = %L$q$, c2, v_b1), 'bukan teknisi', 'a customer cannot be assigned as technician');
  update public.service_bookings set technician_id = t1 where id in (v_b1, v_b2);
  update public.service_bookings set status = 'confirmed' where id in (v_b1, v_b2, v_b3);
  perform t_denied(format($q$update public.service_bookings set status = 'in_progress' where id = %L$q$, v_b2), 'harus dibayar', 'a quoted ticket cannot start work unpaid');
  update public.service_bookings set status = 'in_progress' where id = v_b3;
  perform t_reset();
  perform t_assert((select status::text from public.service_bookings where id = v_b3) = 'in_progress', 'ticket without a quote can start work');

  perform t_as(c1, 'authenticated');
  perform t_noop(format($q$update public.service_bookings set technician_id = %L where id = %L$q$, t2, v_b1), 'a customer cannot reassign technicians');
  perform t_noop(format($q$update public.service_bookings set status = 'dibayar_escrow' where id = %L$q$, v_b1), 'a customer cannot set statuses');
  v_pay := public.create_payment_transaction('booking', v_b1);
  perform t_reset();
  perform t_assert((v_pay ->> 'gross_amount')::int = 150000, 'booking amount = quote');
  perform t_as(adm, 'authenticated');
  perform t_denied(format($q$update public.service_bookings set technician_id = %L where id = %L$q$, t2, v_b1), 'tidak bisa diganti', 'technician locked once payment started');
  perform t_reset();

  -- split 10%: fee 15000, technician 135000
  perform t_as(null, 'service_role');
  perform t_assert(public.apply_midtrans_notification(v_pay ->> 'midtrans_order_id', 'paid', 'settlement', 'accept', 'bca_va', 'b', 150000, '{}', 15000, 135000, 0) = 'paid', 'booking settlement');
  perform t_assert(public.apply_midtrans_notification(v_pay ->> 'midtrans_order_id', 'paid', 'settlement', 'accept', 'bca_va', 'b', 150000, '{}', 15000, 135000, 0) = 'duplicate', 'booking settlement replay');
  perform t_reset();
  perform t_assert((select status::text from public.service_bookings where id = v_b1) = 'dibayar_escrow', 'ticket is dibayar_escrow');
  select id into v_ledger from public.escrow_ledger where booking_id = v_b1;
  perform t_assert((select technician_id = t1 and technician_amount = 135000 and platform_fee = 15000 and part_amount = 0 from public.escrow_ledger where id = v_ledger), 'ledger carries the technician and the split');
  perform t_assert((select count(*) from public.escrow_ledger where booking_id = v_b1) = 1, 'one ledger row for the ticket');

  perform t_as(t1, 'authenticated');
  v_bal := public.technician_balance(t1);
  perform t_assert((v_bal ->> 'held')::int = 135000 and (v_bal ->> 'available')::int = 0, 'technician sees 135000 held, 0 available');
  perform t_assert((select count(*) from public.escrow_ledger) = 1, 'technician sees only their ledger row');
  perform t_assert((select count(*) from public.escrow_movements) = 1, 'and their movements');
  perform t_denied(format($q$select public.release_escrow(%L, 'full')$q$, v_ledger), 'admin', 'technician cannot release');
  perform t_denied(format($q$select public.technician_balance(%L)$q$, t2), 'bukan milikmu', 'technician cannot read another balance');
  perform t_denied(format($q$select public.record_technician_payout(%L, 1, 'x', null)$q$, t1), 'admin', 'technician cannot pay themselves out');
  perform t_reset();
  perform t_as(t2, 'authenticated');
  perform t_assert((select count(*) from public.escrow_ledger) = 0, 'another technician sees nothing');
  perform t_reset();
  perform t_as(c1, 'authenticated');
  perform t_assert((select count(*) from public.escrow_ledger) = 0, 'the customer sees no ledger');
  perform t_reset();

  perform t_as(adm, 'authenticated');
  perform t_denied(format($q$select public.release_escrow(%L, 'partial', 50000)$q$, v_ledger), 'dikerjakan', 'no partial release before work starts');
  update public.service_bookings set status = 'in_progress' where id = v_b1;
  perform t_denied(format($q$select public.release_escrow(%L, 'full')$q$, v_ledger), 'selesai', 'no full release before the job is done');
  perform t_denied(format($q$select public.release_escrow(%L, 'partial', 135000)$q$, v_ledger), 'kurang dari sisa', 'partial must leave something behind');
  perform t_denied(format($q$select public.release_escrow(%L, 'partial', 0)$q$, v_ledger), 'lebih dari 0', 'partial must be positive');
  perform public.release_escrow(v_ledger, 'partial', 50000, 'termin 1');
  perform t_reset();
  perform t_assert((select status = 'released_partial' and technician_released = 50000 from public.escrow_ledger where id = v_ledger), 'released_partial 50000');
  perform t_as(t1, 'authenticated');
  v_bal := public.technician_balance(t1);
  perform t_assert((v_bal ->> 'held')::int = 85000 and (v_bal ->> 'available')::int = 50000, 'balance: 85000 held, 50000 available');
  perform t_reset();

  perform t_as(adm, 'authenticated');
  perform t_denied(format($q$select public.record_technician_payout(%L, 60000, 'ghost/proof.png', null)$q$, t1), 'melebihi saldo', 'cannot pay out more than available');
  perform t_denied(format($q$select public.record_technician_payout(%L, 1000, '', null)$q$, t1), 'bukti transfer', 'proof is mandatory');
  perform t_denied(format($q$select public.record_technician_payout(%L, 1000, 'p.png', null)$q$, c2), 'bukan teknisi', 'payee must be a technician');
  v_payout := public.record_technician_payout(t1, 30000, t1::text || '/p1.png', 'transfer BCA');
  perform t_denied(format($q$select public.record_technician_payout(%L, 30000, 'p.png', null)$q$, t1), 'melebihi saldo', 'the remaining 20000 cannot be paid out as 30000');
  perform t_reset();
  perform t_as(t1, 'authenticated');
  v_bal := public.technician_balance(t1);
  perform t_assert((v_bal ->> 'available')::int = 20000 and (v_bal ->> 'paid_out')::int = 30000, 'after a 30000 payout: 20000 available, 30000 paid out');
  perform t_assert((select count(*) from public.technician_payouts) = 1, 'technician sees their payout');
  perform t_denied($q$update public.technician_payouts set amount = 999999$q$, 'permission denied', 'payouts cannot be edited by the technician');
  perform t_reset();

  perform t_as(adm, 'authenticated');
  update public.service_bookings set status = 'completed' where id = v_b1;
  perform public.release_escrow(v_ledger, 'full', null, 'selesai');
  perform t_reset();
  perform t_assert((select status = 'released_full' and technician_released = 135000 and released_at is not null from public.escrow_ledger where id = v_ledger), 'released_full');
  perform t_as(t1, 'authenticated');
  v_bal := public.technician_balance(t1);
  perform t_assert((v_bal ->> 'held')::int = 0 and (v_bal ->> 'available')::int = 105000 and (v_bal ->> 'paid_out')::int = 30000, 'final: 0 held, 105000 available, 30000 paid');
  perform t_assert((select count(*) from public.escrow_movements) = 3, 'history: held, release_partial, release_full');
  perform t_reset();

  -- G. refunding a partially released ticket returns only what is still held ---------
  perform t_as(c1, 'authenticated');
  v_pay := public.create_payment_transaction('booking', v_b2);
  perform t_reset();
  perform t_as(null, 'service_role');
  perform public.apply_midtrans_notification(v_pay ->> 'midtrans_order_id', 'paid', 'settlement', 'accept', 'qris', 'c', 150000, '{}', 15000, 135000, 0);
  perform t_reset();
  perform t_as(adm, 'authenticated');
  update public.service_bookings set status = 'in_progress' where id = v_b2;
  select id into v_ledger from public.escrow_ledger where booking_id = v_b2;
  perform public.release_escrow(v_ledger, 'partial', 40000);
  perform public.refund_escrow(v_ledger, 'dibatalkan teknisi');
  perform t_reset();
  perform t_assert((select status = 'refunded' and refunded_amount = 110000 from public.escrow_ledger where id = v_ledger), 'refund = total 150000 - 40000 already released');
  perform t_assert((select status::text from public.service_bookings where id = v_b2) = 'cancelled', 'refund cancelled the ticket');
  perform t_as(t1, 'authenticated');
  v_bal := public.technician_balance(t1);
  perform t_assert((v_bal ->> 'held')::int = 0 and (v_bal ->> 'available')::int = 145000, 'technician keeps the 40000 already released (105000 + 40000)');
  perform t_reset();

  -- H. payout proofs bucket ----------------------------------------------------------
  perform t_as(adm, 'authenticated');
  insert into storage.objects (bucket_id, name) values ('payout-proofs', t1::text || '/proof-a.png');
  perform t_reset();
  perform t_as(t1, 'authenticated');
  perform t_assert((select count(*) from storage.objects where bucket_id = 'payout-proofs') = 1, 'technician can read their own proof');
  perform t_denied(format($q$insert into storage.objects (bucket_id, name) values ('payout-proofs', %L)$q$, t1::text || '/forged.png'), 'row-level security', 'technician cannot upload proofs');
  perform t_reset();
  perform t_as(t2, 'authenticated');
  perform t_assert((select count(*) from storage.objects where bucket_id = 'payout-proofs') = 0, 'another technician cannot see it');
  perform t_reset();
  perform t_as(c1, 'authenticated');
  perform t_assert((select count(*) from storage.objects where bucket_id = 'payout-proofs') = 0, 'a customer cannot see it');
  perform t_reset();
end $$;
