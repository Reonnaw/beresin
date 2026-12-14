\set ON_ERROR_STOP on
-- F6: work proof, customer confirmation, warranty card, escrow release on confirmation, blockchain queue.
-- Runs after scenario.sql (helpers and fixtures). Needs 20261214000000_work_proof_warranty.sql applied.
do $$
declare
  c1 constant uuid := '00000000-0000-0000-0000-0000000000c1';
  c2 constant uuid := '00000000-0000-0000-0000-0000000000c2';
  adm constant uuid := '00000000-0000-0000-0000-00000000000a';
  t1 constant uuid := '00000000-0000-0000-0000-0000000000b1';
  t2 constant uuid := '00000000-0000-0000-0000-0000000000b2';
  part constant uuid := '00000000-0000-0000-0000-0000000000d1';
  issue constant uuid := '00000000-0000-0000-0000-0000000000e1';
  v_b uuid; v_b2 uuid; v_b3 uuid; v_o uuid; v_pay jsonb; v_ledger uuid; v_w uuid; v_w2 uuid; v_hash text;
  v_notes constant text := 'Kipas dibersihkan, pasta termal diganti, uji beban 15 menit stabil.';
  v_json jsonb; v_proof uuid; v_bal jsonb;
begin
  -- A. a quoted ticket, paid into escrow, in progress ---------------------------------------
  perform t_as(c1, 'authenticated');
  insert into public.service_bookings (user_id, service_type, scheduled_at, diagnosis)
    values (c1, 'drop_off', now() + interval '2 days', jsonb_build_object('findings', jsonb_build_array(jsonb_build_object('issueId', issue)))) returning id into v_b;
  perform t_reset();
  perform t_as(adm, 'authenticated');
  update public.service_bookings set technician_id = t1 where id = v_b;
  update public.service_bookings set status = 'confirmed' where id = v_b;
  perform t_reset();
  perform t_as(c1, 'authenticated');
  v_pay := public.create_payment_transaction('booking', v_b);
  perform t_reset();
  perform t_as(null, 'service_role');
  perform public.apply_midtrans_notification(v_pay ->> 'midtrans_order_id', 'paid', 'settlement', 'accept', 'qris', 'w1', 150000, '{}', 15000, 135000, 0);
  perform t_reset();
  select id into v_ledger from public.escrow_ledger where booking_id = v_b;
  perform t_as(adm, 'authenticated');
  update public.service_bookings set status = 'in_progress' where id = v_b;
  perform t_denied(format($q$update public.service_bookings set status = 'completed' where id = %L$q$, v_b), 'bukti kerja', 'an admin cannot complete a ticket by hand');
  perform t_denied(format($q$update public.service_bookings set status = 'menunggu_konfirmasi' where id = %L$q$, v_b), 'unggah bukti kerja', 'an admin cannot fake the waiting state either');
  perform t_reset();

  -- storage policies: who may put files under bookings/<id>/
  perform t_as(t1, 'authenticated');
  insert into storage.objects (bucket_id, name) values ('work-proofs', 'bookings/' || v_b || '/a.jpg');
  insert into storage.objects (bucket_id, name) values ('work-proofs', 'bookings/' || v_b || '/b.mp4');
  perform t_assert(true, 'the assigned technician uploads proof files');
  perform t_denied(format($q$insert into storage.objects (bucket_id, name) values ('work-proofs', 'bookings/%s/../x.jpg')$q$, v_b), 'row-level security', 'path tricks are refused');
  perform t_denied(format($q$insert into storage.objects (bucket_id, name) values ('work-proofs', 'bookings/%s/deep/x.jpg')$q$, v_b), 'row-level security', 'only one folder level is allowed');
  perform t_denied(format($q$insert into storage.objects (bucket_id, name) values ('work-proofs', 'orders/%s/x.jpg')$q$, v_b), 'row-level security', 'a ticket id is not an order folder');
  perform t_reset();
  perform t_as(t2, 'authenticated');
  perform t_denied(format($q$insert into storage.objects (bucket_id, name) values ('work-proofs', 'bookings/%s/t2.jpg')$q$, v_b), 'row-level security', 'another technician cannot upload');
  perform t_assert((select count(*) from storage.objects where bucket_id = 'work-proofs') = 0, 'another technician cannot read the files');
  perform t_reset();
  perform t_as(c1, 'authenticated');
  perform t_denied(format($q$insert into storage.objects (bucket_id, name) values ('work-proofs', 'bookings/%s/c1.jpg')$q$, v_b), 'row-level security', 'the customer cannot upload');
  perform t_assert((select count(*) from storage.objects where bucket_id = 'work-proofs') = 2, 'the customer can read the files of their ticket');
  perform t_reset();
  perform t_as(c2, 'authenticated');
  perform t_assert((select count(*) from storage.objects where bucket_id = 'work-proofs') = 0, 'another customer cannot read them');
  perform t_reset();

  -- submit_work_proof rules
  perform t_as(t2, 'authenticated');
  perform t_denied(format($q$select public.submit_work_proof('booking', %L, array['bookings/%s/a.jpg'], %L)$q$, v_b, v_b, v_notes), 'tidak bisa mengunggah', 'another technician cannot submit');
  perform t_reset();
  perform t_as(c1, 'authenticated');
  perform t_denied(format($q$select public.submit_work_proof('booking', %L, array['bookings/%s/a.jpg'], %L)$q$, v_b, v_b, v_notes), 'tidak bisa mengunggah', 'the customer cannot submit');
  perform t_denied(format($q$insert into public.work_proofs (booking_id, submitted_by, media_urls, action_notes) values (%L, %L, array['x'], %L)$q$, v_b, c1, v_notes), 'permission denied', 'proofs cannot be inserted directly');
  perform t_reset();
  perform t_as(t1, 'authenticated');
  perform t_denied(format($q$select public.submit_work_proof('booking', %L, array['bookings/%s/a.jpg'], 'terlalu pendek')$q$, v_b, v_b), 'minimal 20', 'notes need 20 characters');
  perform t_denied(format($q$select public.submit_work_proof('booking', %L, array[]::text[], %L)$q$, v_b, v_notes), 'minimal satu', 'at least one file');
  perform t_denied(format($q$select public.submit_work_proof('booking', %L, array['bookings/%s/ghost.jpg'], %L)$q$, v_b, v_b, v_notes), 'belum selesai diunggah', 'files must exist in storage');
  perform t_denied(format($q$select public.submit_work_proof('booking', %L, array['bookings/%s/a.jpg'], %L)$q$, v_b, gen_random_uuid(), v_notes), 'tidak valid', 'files must belong to this ticket');
  v_proof := public.submit_work_proof('booking', v_b, array['bookings/' || v_b || '/b.mp4', 'bookings/' || v_b || '/a.jpg'], v_notes);
  perform t_reset();
  perform t_assert((select status::text from public.service_bookings where id = v_b) = 'menunggu_konfirmasi', 'ticket waits for the customer');
  perform t_assert((select media_urls = array['bookings/' || v_b || '/a.jpg', 'bookings/' || v_b || '/b.mp4'] and technician_id = t1 from public.work_proofs where id = v_proof), 'proof stored with sorted paths and the technician');
  perform t_as(t1, 'authenticated');
  perform public.submit_work_proof('booking', v_b, array['bookings/' || v_b || '/a.jpg'], v_notes || ' Koreksi catatan.');
  perform t_reset();
  perform t_assert((select count(*) = 1 and cardinality(min(media_urls)) = 1 from public.work_proofs where booking_id = v_b), 're-submitting replaces the proof, one row per ticket');
  perform t_as(t1, 'authenticated');
  perform public.submit_work_proof('booking', v_b, array['bookings/' || v_b || '/a.jpg', 'bookings/' || v_b || '/b.mp4'], v_notes);
  perform t_reset();

  -- the customer sees the proof; nobody else does
  perform t_as(c1, 'authenticated');
  perform t_assert((select count(*) from public.work_proofs where booking_id = v_b) = 1, 'the customer reads the proof of their ticket');
  perform t_reset();
  perform t_as(c2, 'authenticated');
  perform t_assert((select count(*) from public.work_proofs where booking_id = v_b) = 0, 'another customer does not');
  perform t_denied(format($q$select public.confirm_work_proof('booking', %L)$q$, v_b), 'tidak ditemukan', 'another customer cannot confirm');
  perform t_reset();
  perform t_as(t1, 'authenticated');
  perform t_denied(format($q$select public.confirm_work_proof('booking', %L)$q$, v_b), 'tidak ditemukan', 'the technician cannot confirm their own work');
  perform t_reset();
  perform t_as(adm, 'authenticated');
  perform t_denied(format($q$select public.confirm_work_proof('booking', %L)$q$, v_b), 'tidak ditemukan', 'an admin cannot confirm on the customer''s behalf');
  perform t_denied(format($q$update public.service_bookings set status = 'completed' where id = %L$q$, v_b), 'dikonfirmasi pelanggan', 'still no way around the customer');
  perform public.release_escrow(v_ledger, 'partial', 35000, 'termin');
  perform t_reset();
  perform t_assert((select status = 'released_partial' from public.escrow_ledger where id = v_ledger), 'a partial release is still possible while waiting');

  -- confirmation ------------------------------------------------------------------------------------
  perform t_as(c1, 'authenticated');
  v_w := public.confirm_work_proof('booking', v_b);
  v_w2 := public.confirm_work_proof('booking', v_b);
  perform t_reset();
  perform t_assert(v_w = v_w2, 'a second confirm returns the same warranty');
  perform t_assert((select count(*) from public.warranties where booking_id = v_b) = 1, 'exactly one warranty');
  perform t_assert((select status::text from public.service_bookings where id = v_b) = 'completed', 'ticket is completed');
  perform t_assert((select customer_confirmed_at is not null from public.work_proofs where id = v_proof), 'proof is stamped');
  perform t_assert((select warranty_code ~ '^BRS-20[0-9]{2}-[0-9A-F]{4}$' and status = 'active' and customer_id = c1 and technician_id = t1 from public.warranties where id = v_w), 'warranty code, status, parties');
  perform t_assert((select service_warranty_expires_at = issued_at + interval '30 days' and part_warranty_expires_at = issued_at + interval '90 days' from public.warranties where id = v_w), 'service 30 days, part 90 days after confirmation');
  perform t_assert((select blockchain_status::text = 'queued' and tx_hash is null from public.warranties where id = v_w), 'queued for the blockchain');
  select proof_hash into v_hash from public.warranties where id = v_w;
  perform t_assert(v_hash = public.warranty_proof_hash('booking', v_b, c1, t1, (select device_info ->> 'summary' from public.warranties where id = v_w), v_notes,
    (select media_urls from public.work_proofs where id = v_proof), (select issued_at from public.warranties where id = v_w)), 'stored hash equals the recomputed hash');
  perform t_assert((select device_info ->> 'summary' from public.warranties where id = v_w) = 'Servis laptop: Kipas bising', 'device summary lists the findings');
  perform t_assert(public.warranty_proof_hash('booking', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', null,
    'Servis laptop: Kipas bising', E'Kipas dibersihkan.\nUji 15 menit.', array['bookings/x/b.jpg', 'bookings/x/a.jpg'], '2026-12-15T03:12:00Z')
    = '6be69a5749c97874b9d185f11e489252ec10060a9e31705c9b84f1bdff861a4c', 'fixed vector hash (same value is asserted in lib/blockchain/proof-hash.test.mjs)');
  perform t_assert(public.warranty_proof_hash('booking', v_b, c1, t1, 'x', 'a', array['p'], now()) <> public.warranty_proof_hash('booking', v_b, c1, t1, 'x', 'b', array['p'], now()), 'changing the notes changes the hash');

  -- escrow released in the same step
  perform t_assert((select status = 'released_full' and technician_released = 135000 from public.escrow_ledger where id = v_ledger), 'escrow is released_full');
  perform t_assert((select count(*) = 1 from public.escrow_movements where ledger_id = v_ledger and kind = 'release_full' and amount = 100000 + 15000 and technician_amount = 100000 and actor_id = c1), 'release movement: remaining 100000 + fee 15000, by the customer');
  perform t_as(t1, 'authenticated');
  v_bal := public.technician_balance(t1);
  perform t_reset();
  perform t_assert((v_bal ->> 'held')::int = 0 and (v_bal ->> 'available')::int >= 135000, 'technician balance: nothing held, 135000 available');
  perform t_as(t1, 'authenticated');
  perform t_denied(format($q$select public.submit_work_proof('booking', %L, array['bookings/%s/a.jpg'], %L)$q$, v_b, v_b, v_notes), 'sedang dikerjakan', 'no proof after completion');
  perform t_reset();
  perform t_as(adm, 'authenticated');
  perform t_denied(format($q$select public.refund_escrow(%L)$q$, v_ledger), 'sudah selesai', 'no refund after the release');
  perform t_reset();

  -- blockchain queue is server-side only
  perform t_as(c1, 'authenticated');
  perform t_denied(format($q$select public.mark_warranty_anchored(%L, %L, 1, now(), 'mock')$q$, v_w, '0x' || repeat('a', 64)), 'permission denied', 'a customer cannot write blockchain data');
  perform t_denied(format($q$update public.warranties set blockchain_status = 'confirmed' where id = %L$q$, v_w), 'permission denied', 'nor update the table');
  perform t_reset();
  perform t_as(null, 'service_role');
  perform public.mark_warranty_anchored(v_w, '0x' || repeat('a', 64), 71204518, '2026-12-15T03:42:00Z', 'mock');
  perform public.mark_warranty_anchored(v_w, '0x' || repeat('b', 64), 1, now(), 'mock');
  perform public.mark_warranty_anchor_failed(v_w);
  perform t_reset();
  perform t_assert((select blockchain_status::text = 'confirmed' and tx_hash = '0x' || repeat('a', 64) and block_number = 71204518 and blockchain_network = 'mock' from public.warranties where id = v_w), 'anchored once; replays and late failures change nothing');

  -- reading warranties
  perform t_as(c1, 'authenticated');
  perform t_assert((select count(*) from public.warranties) = 1, 'the customer reads their warranty');
  perform t_reset();
  perform t_as(t1, 'authenticated');
  perform t_assert((select count(*) from public.warranties) = 1, 'the technician reads the warranty of their work');
  perform t_reset();
  perform t_as(c2, 'authenticated');
  perform t_assert((select count(*) from public.warranties) = 0, 'another customer reads none');
  perform t_reset();
  perform t_as(null, 'anon');
  perform t_denied($q$select * from public.warranties$q$, 'permission denied', 'anon cannot read the table');
  v_json := public.get_public_warranty(v_w);
  perform t_reset();
  perform t_assert(v_json ->> 'warranty_code' = (select warranty_code from public.warranties where id = v_w) and v_json ->> 'effective_status' = 'active', 'anyone with the link can look the warranty up');
  perform t_assert(v_json ->> 'customer_initials' ~ '^[A-Z]\.( [A-Z]\.)?$', 'the customer is public as initials only');
  perform t_assert(v_json ->> 'technician_name' = 'Tekno Satu', 'the responsible technician is named (F7)');
  perform t_assert(v_json::text not like '%Cust Satu%' and v_json::text not like '%bookings/%' and v_json::text not like '%@%', 'no customer name, files or e-mails in the public payload');
  perform t_assert(v_json ->> 'tx_hash' = '0x' || repeat('a', 64) and v_json ->> 'proof_hash' = v_hash, 'public payload carries hash and chain data');
  perform t_as(null, 'anon');
  perform t_assert(public.get_public_warranty(gen_random_uuid()) is null, 'unknown id gives nothing');
  perform t_reset();

  -- B. refund while the customer is still to confirm; and a ticket that never needed payment ----------------------------
  perform t_as(c1, 'authenticated');
  insert into public.service_bookings (user_id, service_type, scheduled_at, diagnosis)
    values (c1, 'drop_off', now() + interval '3 days', jsonb_build_object('findings', jsonb_build_array(jsonb_build_object('issueId', issue)))) returning id into v_b2;
  insert into public.service_bookings (user_id, service_type, scheduled_at, diagnosis)
    values (c1, 'drop_off', now() + interval '4 days', '{}') returning id into v_b3;
  perform t_reset();
  perform t_as(adm, 'authenticated');
  update public.service_bookings set technician_id = t1 where id in (v_b2, v_b3);
  update public.service_bookings set status = 'confirmed' where id in (v_b2, v_b3);
  update public.service_bookings set status = 'in_progress' where id = v_b3;
  perform t_reset();
  perform t_as(c1, 'authenticated');
  v_pay := public.create_payment_transaction('booking', v_b2);
  perform t_reset();
  perform t_as(null, 'service_role');
  perform public.apply_midtrans_notification(v_pay ->> 'midtrans_order_id', 'paid', 'settlement', 'accept', 'qris', 'w2', 150000, '{}', 15000, 135000, 0);
  perform t_reset();
  perform t_as(adm, 'authenticated');
  update public.service_bookings set status = 'in_progress' where id = v_b2;
  perform t_reset();
  perform t_as(t1, 'authenticated');
  insert into storage.objects (bucket_id, name) values ('work-proofs', 'bookings/' || v_b2 || '/a.jpg'), ('work-proofs', 'bookings/' || v_b3 || '/a.jpg');
  perform public.submit_work_proof('booking', v_b2, array['bookings/' || v_b2 || '/a.jpg'], v_notes);
  perform public.submit_work_proof('booking', v_b3, array['bookings/' || v_b3 || '/a.jpg'], v_notes);
  perform t_reset();
  perform t_as(adm, 'authenticated');
  perform public.refund_escrow((select id from public.escrow_ledger where booking_id = v_b2), 'bukti ditolak');
  perform t_reset();
  perform t_assert((select status::text from public.service_bookings where id = v_b2) = 'cancelled', 'a disputed ticket waiting for confirmation can be refunded and cancelled');
  perform t_as(c1, 'authenticated');
  perform t_denied(format($q$select public.confirm_work_proof('booking', %L)$q$, v_b2), 'belum ada bukti', 'a cancelled ticket cannot be confirmed');
  v_w2 := public.confirm_work_proof('booking', v_b3);
  perform t_reset();
  perform t_assert((select status::text from public.service_bookings where id = v_b3) = 'completed' and (select count(*) from public.escrow_ledger where booking_id = v_b3) = 0, 'an unpaid ticket still completes, with no escrow to release');

  -- C. an order: delivery proof from the shop, part warranty from the part --------------------------------------------
  update public.spare_parts set warranty_days = 120 where id = part;
  perform t_as(c1, 'authenticated');
  v_o := public.place_order(jsonb_build_array(jsonb_build_object('spare_part_id', part, 'quantity', 2)), 'Jl. Garansi 1');
  v_pay := public.create_payment_transaction('order', v_o);
  perform t_reset();
  perform t_as(null, 'service_role');
  perform public.apply_midtrans_notification(v_pay ->> 'midtrans_order_id', 'paid', 'settlement', 'accept', 'qris', 'w3', 200000, '{}', 0, 0, 200000);
  perform t_reset();
  perform t_as(adm, 'authenticated');
  update public.orders set status = 'shipped' where id = v_o;
  insert into storage.objects (bucket_id, name) values ('work-proofs', 'orders/' || v_o || '/resi.jpg');
  perform t_reset();
  perform t_as(t1, 'authenticated');
  perform t_denied(format($q$select public.submit_work_proof('order', %L, array['orders/%s/resi.jpg'], %L)$q$, v_o, v_o, v_notes), 'hanya admin', 'a technician cannot submit order proof');
  perform t_reset();
  perform t_as(adm, 'authenticated');
  perform t_denied(format($q$update public.orders set status = 'delivered' where id = %L$q$, v_o), 'bukti kerja', 'an admin cannot mark an order delivered by hand');
  perform public.submit_work_proof('order', v_o, array['orders/' || v_o || '/resi.jpg'], 'Part dikirim dengan kurir, diterima dan dipasang di tempat pelanggan.');
  perform t_reset();
  perform t_assert((select status::text from public.orders where id = v_o) = 'menunggu_konfirmasi', 'order waits for the customer');
  perform t_as(c2, 'authenticated');
  perform t_denied(format($q$select public.confirm_work_proof('order', %L)$q$, v_o), 'tidak ditemukan', 'another customer cannot confirm the order');
  perform t_reset();
  perform t_as(c1, 'authenticated');
  v_w2 := public.confirm_work_proof('order', v_o);
  perform t_reset();
  perform t_assert((select status::text from public.orders where id = v_o) = 'delivered', 'order is delivered');
  perform t_assert((select service_warranty_expires_at is null and part_warranty_expires_at = issued_at + interval '120 days' and technician_id is null from public.warranties where id = v_w2), 'order: no service warranty, part warranty from the part (120 days)');
  perform t_assert((select device_info ->> 'summary' = 'Part: RAM Test x2 (RAM-T)' and (device_info -> 'parts' -> 0 ->> 'warranty_days')::int = 120 from public.warranties where id = v_w2), 'order device info lists the part');
  perform t_assert((select status = 'released_full' and technician_released = 0 from public.escrow_ledger where order_id = v_o), 'order escrow released_full');
  perform t_assert((select count(*) from public.warranties) = 3, 'three warranties in total');
  raise notice 'ok   work proof scenario complete';
end $$;
