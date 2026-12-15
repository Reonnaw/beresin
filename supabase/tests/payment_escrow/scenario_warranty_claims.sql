\set ON_ERROR_STOP on
-- F7: public verification and warranty claims.
-- Runs after scenario.sql (helpers and fixtures) and scenario_work_proof.sql. Needs 20261215000000_warranty_claims.sql.
do $$
declare
  c1 constant uuid := '00000000-0000-0000-0000-0000000000c1';
  c2 constant uuid := '00000000-0000-0000-0000-0000000000c2';
  adm constant uuid := '00000000-0000-0000-0000-00000000000a';
  t1 constant uuid := '00000000-0000-0000-0000-0000000000b1';
  t2 constant uuid := '00000000-0000-0000-0000-0000000000b2';
  v_notes constant text := 'Kipas dibersihkan, pasta termal diganti, uji beban 15 menit stabil.';
  v_complaint constant text := 'Kipas kembali bising dan laptop panas setelah dipakai dua hari.';
  v_b uuid; v_w uuid; v_w2 uuid; v_claim uuid; v_claim2 uuid; v_rework uuid; v_json jsonb; v_code text;
  v_ev1 text; v_ev2 text; v_n int;
begin
  update public.profiles set phone = '081234567890' where id = c1;

  -- A. a finished home-service ticket with a warranty -------------------------------------------------
  perform t_as(c1, 'authenticated');
  insert into public.service_bookings (user_id, service_type, scheduled_at, address)
    values (c1, 'home_service', now() + interval '2 days', 'Jl. Rahasia No. 12, Bandung') returning id into v_b;
  perform t_reset();
  perform t_as(adm, 'authenticated');
  update public.service_bookings set technician_id = t1 where id = v_b;
  update public.service_bookings set status = 'confirmed' where id = v_b;
  update public.service_bookings set status = 'in_progress' where id = v_b;
  perform t_reset();
  perform t_as(t1, 'authenticated');
  insert into storage.objects (bucket_id, name) values ('work-proofs', 'bookings/' || v_b || '/a.jpg');
  perform public.submit_work_proof('booking', v_b, array['bookings/' || v_b || '/a.jpg'], v_notes);
  perform t_reset();
  perform t_as(c1, 'authenticated');
  v_w := public.confirm_work_proof('booking', v_b);
  perform t_reset();
  select warranty_code into v_code from public.warranties where id = v_w;

  -- B. the public lookup: no personal data ---------------------------------------------------------
  perform t_as(null, 'anon');
  v_json := public.get_public_warranty(v_w);
  perform t_assert(public.get_public_warranty(gen_random_uuid()) is null, 'unknown id gives nothing');
  perform t_reset();
  perform t_assert(v_json ->> 'warranty_code' = v_code and v_json ->> 'effective_status' = 'active', 'anyone with the link can look the warranty up');
  perform t_assert(v_json ->> 'customer_initials' = 'C. S.', 'the customer is shown as initials only');
  perform t_assert(v_json ->> 'technician_name' = 'Tekno Satu' and v_json ->> 'action_notes' = v_notes, 'the responsible technician and the action notes are shown');
  perform t_assert(v_json::text not like '%Cust Satu%' and v_json::text not like '%081234567890%' and v_json::text not like '%Rahasia%' and v_json::text not like '%@%' and v_json::text not like '%bookings/%',
    'no customer name, phone, address, e-mail or file path in the public payload');
  perform t_assert(v_json -> 'claims' = '[]'::jsonb, 'no claims yet');
  perform t_as(null, 'anon');
  perform t_assert(public.get_public_warranty_media(v_w) = array['bookings/' || v_b || '/a.jpg'] and public.get_public_warranty_media(gen_random_uuid()) is null,
    'the proof file paths are public for a warranty id (the files themselves stay private), and unknown ids give nothing');
  perform t_denied(format($q$select * from storage.objects where bucket_id = 'work-proofs'$q$), 'permission denied', 'anon cannot read the storage table');
  perform t_reset();

  -- C. filing a claim: who, what, and the evidence files -------------------------------------------------
  v_ev1 := v_w || '/' || gen_random_uuid() || '.jpg';
  v_ev2 := v_w || '/' || gen_random_uuid() || '.mp4';
  perform t_as(c1, 'authenticated');
  insert into storage.objects (bucket_id, name) values ('claim-evidence', v_ev1);
  insert into storage.objects (bucket_id, name) values ('claim-evidence', v_ev2);
  perform t_assert(true, 'the warranty''s customer uploads claim evidence');
  perform t_denied(format($q$insert into storage.objects (bucket_id, name) values ('claim-evidence', '%s/deep/x.jpg')$q$, v_w), 'row-level security', 'only one folder level');
  perform t_denied(format($q$insert into storage.objects (bucket_id, name) values ('claim-evidence', '%s/x.jpg')$q$, gen_random_uuid()), 'row-level security', 'not into somebody else''s warranty folder');
  perform t_reset();
  perform t_as(c2, 'authenticated');
  perform t_denied(format($q$insert into storage.objects (bucket_id, name) values ('claim-evidence', '%s/%s.jpg')$q$, v_w, gen_random_uuid()), 'row-level security', 'another customer cannot upload');
  perform t_assert((select count(*) from storage.objects where bucket_id = 'claim-evidence') = 0, 'another customer cannot read the evidence');
  perform t_denied(format($q$select public.submit_warranty_claim(%L, %L)$q$, v_w, v_complaint), 'hanya pemilik', 'another customer cannot claim');
  perform t_reset();
  perform t_as(t1, 'authenticated');
  perform t_denied(format($q$select public.submit_warranty_claim(%L, %L)$q$, v_w, v_complaint), 'hanya pemilik', 'the technician cannot claim their own work');
  perform t_assert((select count(*) from storage.objects where bucket_id = 'claim-evidence') = 2, 'the technician reads the evidence of their warranty');
  perform t_reset();
  perform t_as(null, 'anon');
  perform t_denied(format($q$select public.submit_warranty_claim(%L, %L)$q$, v_w, v_complaint), 'permission denied', 'a visitor cannot claim');
  perform t_reset();

  perform t_as(c1, 'authenticated');
  perform t_denied(format($q$select public.submit_warranty_claim(%L, 'terlalu pendek')$q$, v_w), 'minimal 20', 'the complaint needs 20 characters');
  perform t_denied(format($q$select public.submit_warranty_claim(%L, %L, array[%L])$q$, v_w, v_complaint, v_w || '/' || gen_random_uuid() || '.jpg'), 'belum selesai diunggah', 'evidence must exist in storage');
  perform t_denied(format($q$select public.submit_warranty_claim(%L, %L, array['x/y.jpg'])$q$, v_w, v_complaint), 'tidak valid', 'evidence must sit in this warranty''s folder');
  perform t_denied(format($q$select public.submit_warranty_claim(%L, %L, array[%L, %L])$q$, v_w, v_complaint, v_ev1, v_ev1), 'tidak valid', 'the same file twice is refused');
  perform t_denied(format($q$insert into public.warranty_claims (warranty_id, claimant_id, complaint_description) values (%L, %L, %L)$q$, v_w, c1, v_complaint), 'permission denied', 'claims cannot be inserted directly');
  v_claim := public.submit_warranty_claim(v_w, '  ' || v_complaint || '  ', array[v_ev2, v_ev1]);
  perform t_reset();

  perform t_assert((select status::text = 'claimed' from public.warranties where id = v_w), 'the warranty turns claimed');
  perform t_assert((select status::text = 'submitted' and claimant_id = c1 and complaint_description = v_complaint and evidence_urls = (select array_agg(e order by e) from unnest(array[v_ev1, v_ev2]) e) from public.warranty_claims where id = v_claim), 'claim stored: trimmed text, sorted evidence');
  perform t_assert((select count(*) = 1 from public.notifications where user_id = t1 and kind = 'warranty_claim' and read_at is null and link = '/technician' and body like '%' || v_code || '%'), 'the technician is notified');
  perform t_assert((select count(*) = 1 from public.notifications where user_id = adm and kind = 'warranty_claim' and link = '/admin/claims'), 'the admin is notified');
  perform t_assert((select count(*) = 0 from public.notifications where user_id in (c1, c2, t2) and kind = 'warranty_claim'), 'nobody else is');

  perform t_as(c1, 'authenticated');
  perform t_denied(format($q$select public.submit_warranty_claim(%L, %L)$q$, v_w, v_complaint), 'sedang dalam proses', 'no second claim while one is open');
  perform t_denied(format($q$insert into storage.objects (bucket_id, name) values ('claim-evidence', '%s/%s.jpg')$q$, v_w, gen_random_uuid()), 'row-level security', 'no more uploads once claimed');
  perform t_reset();

  -- the public card now says so, and still shows nothing private
  perform t_as(null, 'anon');
  v_json := public.get_public_warranty(v_w);
  perform t_reset();
  perform t_assert(v_json ->> 'effective_status' = 'claimed' and jsonb_array_length(v_json -> 'claims') = 1 and v_json -> 'claims' -> 0 ->> 'status' = 'submitted', 'public status is claimed, history lists the claim');
  perform t_assert(v_json::text not like '%bising%' and v_json::text not like '%' || v_ev1 || '%' and not (v_json -> 'claims' -> 0 ? 'complaint_description'), 'the complaint text and files stay private');

  -- who reads a claim
  perform t_as(c1, 'authenticated');
  perform t_assert((select count(*) from public.warranty_claims where id = v_claim) = 1, 'the claimant reads their claim');
  perform t_reset();
  perform t_as(t1, 'authenticated');
  perform t_assert((select count(*) from public.warranty_claims where id = v_claim) = 1, 'the technician reads it');
  perform t_reset();
  perform t_as(adm, 'authenticated');
  perform t_assert((select count(*) from public.warranty_claims where id = v_claim) = 1, 'an admin reads it');
  perform t_assert((select count(*) from storage.objects where bucket_id = 'claim-evidence') >= 2, 'an admin reads the evidence');
  perform t_reset();
  perform t_as(c2, 'authenticated');
  perform t_assert((select count(*) from public.warranty_claims) = 0, 'another customer sees no claims');
  perform t_reset();
  perform t_as(t2, 'authenticated');
  perform t_assert((select count(*) from public.warranty_claims where id = v_claim) = 0, 'another technician does not');
  perform t_denied(format($q$select public.review_warranty_claim(%L, 'review')$q$, v_claim), 'hanya teknisi', 'another technician cannot review');
  perform t_reset();
  perform t_as(c1, 'authenticated');
  perform t_denied(format($q$select public.review_warranty_claim(%L, 'approve_rework')$q$, v_claim), 'hanya teknisi', 'the claimant cannot approve their own claim');
  perform t_reset();

  -- notifications: only read_at can change, and only on your own
  perform t_as(t1, 'authenticated');
  perform t_denied($q$update public.notifications set title = 'x'$q$, 'permission denied', 'a notification''s text cannot be edited');
  perform t_noop(format($q$update public.notifications set read_at = now() where user_id = %L$q$, adm), 'nor somebody else''s notification marked read');
  update public.notifications set read_at = now() where user_id = t1;
  perform t_assert((select count(*) from public.notifications where read_at is not null) = 1 and (select count(*) from public.notifications) = 1, 'the technician marks their own notification read and sees only theirs');
  perform t_reset();

  -- D. reject and a second attempt ----------------------------------------------------------------
  perform t_as(t1, 'authenticated');
  perform t_denied(format($q$select public.review_warranty_claim(%L, 'reject')$q$, v_claim), 'alasan penolakan', 'a rejection needs a reason');
  perform t_denied(format($q$select public.review_warranty_claim(%L, 'bogus')$q$, v_claim), 'tidak dikenal', 'unknown actions are refused');
  perform public.review_warranty_claim(v_claim, 'review');
  perform t_reset();
  perform t_assert((select status::text = 'reviewing' from public.warranty_claims where id = v_claim), 'the technician takes the claim up');
  perform t_as(adm, 'authenticated');
  perform public.review_warranty_claim(v_claim, 'reject', 'Kerusakan akibat tumpahan cairan, bukan pekerjaan sebelumnya.');
  perform t_reset();
  perform t_assert((select status::text = 'rejected' and technician_notes like 'Kerusakan akibat%' from public.warranty_claims where id = v_claim), 'an admin rejects with a reason');
  perform t_assert((select status::text = 'active' from public.warranties where id = v_w), 'the warranty is active again');
  perform t_as(t1, 'authenticated');
  perform t_denied(format($q$select public.review_warranty_claim(%L, 'approve_rework')$q$, v_claim), 'sudah diproses', 'a finished claim cannot be decided again');
  perform t_reset();

  -- E. a new claim, approved: a free repeat ticket ---------------------------------------------------
  perform t_as(c1, 'authenticated');
  v_claim2 := public.submit_warranty_claim(v_w, v_complaint || ' Masalah muncul lagi.');
  perform t_reset();
  perform t_assert((select status::text = 'claimed' from public.warranties where id = v_w) and (select evidence_urls = '{}' from public.warranty_claims where id = v_claim2), 'a claim without files is accepted, and a new one after a rejection');
  perform t_as(t1, 'authenticated');
  perform t_denied(format($q$select public.review_warranty_claim(%L, 'approve_rework', null, now() - interval '1 day')$q$, v_claim2), 'masa depan', 'a repeat date in the past is refused');
  perform public.review_warranty_claim(v_claim2, 'approve_rework', 'Dicek ulang di bengkel.');
  perform t_reset();
  select rework_booking_id into v_rework from public.warranty_claims where id = v_claim2;
  perform t_assert((select status::text = 'approved_rework' and v_rework is not null from public.warranty_claims where id = v_claim2), 'approval links a repeat ticket');
  perform t_assert((select user_id = c1 and technician_id = t1 and status::text = 'confirmed' and estimated_cost is null and notes like 'Servis ulang garansi ' || v_code || '%' and service_type::text = 'home_service' and address = 'Jl. Rahasia No. 12, Bandung'
                    from public.service_bookings where id = v_rework), 'the repeat ticket is the customer''s, assigned to the same technician, free of any quote');
  perform t_assert((select status::text = 'claimed' from public.warranties where id = v_w), 'the warranty stays claimed while the repeat service is open');
  perform t_as(c1, 'authenticated');
  perform t_assert((select count(*) from public.service_bookings where id = v_rework) = 1, 'the customer sees the repeat ticket in their list');
  perform t_reset();

  -- the repeat ticket is worked, proven and confirmed like any other: no payment, no escrow
  perform t_as(adm, 'authenticated');
  perform t_denied(format($q$update public.service_bookings set status = 'completed' where id = %L$q$, v_rework), 'bukti kerja', 'the repeat ticket cannot be completed by hand either');
  update public.service_bookings set status = 'in_progress' where id = v_rework;
  perform t_reset();
  perform t_as(t1, 'authenticated');
  insert into storage.objects (bucket_id, name) values ('work-proofs', 'bookings/' || v_rework || '/r.jpg');
  perform public.submit_work_proof('booking', v_rework, array['bookings/' || v_rework || '/r.jpg'], v_notes || ' Servis ulang.');
  perform t_reset();
  perform t_as(c1, 'authenticated');
  v_w2 := public.confirm_work_proof('booking', v_rework);
  perform t_reset();
  perform t_assert((select status::text = 'resolved' from public.warranty_claims where id = v_claim2), 'finishing the repeat service resolves the claim');
  perform t_assert((select status::text = 'active' from public.warranties where id = v_w), 'and the warranty is active again');
  perform t_assert(v_w2 <> v_w and (select count(*) = 0 from public.escrow_ledger where booking_id = v_rework), 'the repeat service gets its own warranty and never touches escrow');

  -- F. a repeat ticket that is cancelled reopens the claim -------------------------------------------
  perform t_as(c1, 'authenticated');
  v_claim := public.submit_warranty_claim(v_w, v_complaint || ' Ketiga kalinya.');
  perform t_reset();
  perform t_as(adm, 'authenticated');
  perform public.review_warranty_claim(v_claim, 'approve_rework', null, now() + interval '3 days');
  perform t_reset();
  select rework_booking_id into v_rework from public.warranty_claims where id = v_claim;
  perform t_assert((select scheduled_at > now() + interval '2 days' from public.service_bookings where id = v_rework), 'the approver can pick the repeat date');
  perform t_as(adm, 'authenticated');
  update public.service_bookings set status = 'cancelled' where id = v_rework;
  perform t_reset();
  perform t_assert((select status::text = 'reviewing' from public.warranty_claims where id = v_claim) and (select status::text = 'claimed' from public.warranties where id = v_w), 'cancelling the repeat ticket reopens the claim');
  perform t_as(adm, 'authenticated');
  perform public.review_warranty_claim(v_claim, 'reject', 'Pelanggan membatalkan jadwal servis ulang.');
  perform t_reset();

  -- G. an expired warranty cannot be claimed -------------------------------------------------------------
  update public.warranties set service_warranty_expires_at = now() - interval '1 day', part_warranty_expires_at = now() - interval '1 day' where id = v_w;
  perform t_as(c1, 'authenticated');
  perform t_denied(format($q$select public.submit_warranty_claim(%L, %L)$q$, v_w, v_complaint), 'sudah berakhir', 'no claim after both periods end');
  perform t_denied(format($q$insert into storage.objects (bucket_id, name) values ('claim-evidence', '%s/%s.jpg')$q$, v_w, gen_random_uuid()), 'row-level security', 'nor uploads');
  perform t_reset();
  perform t_as(null, 'anon');
  v_json := public.get_public_warranty(v_w);
  perform t_reset();
  perform t_assert(v_json ->> 'effective_status' = 'expired', 'the public status reads expired');

  -- only one of the two periods needs to be running
  update public.warranties set service_warranty_expires_at = now() - interval '1 day', part_warranty_expires_at = now() + interval '10 days' where id = v_w;
  perform t_as(c1, 'authenticated');
  v_claim := public.submit_warranty_claim(v_w, v_complaint || ' Masih dalam masa garansi part.');
  perform t_reset();
  perform t_assert((select status::text = 'claimed' from public.warranties where id = v_w), 'a running part warranty still takes a claim');
  select count(*) into v_n from public.warranty_claims where warranty_id = v_w;
  perform t_assert(v_n = 4, 'four claims were filed on this warranty in total');
end $$;
