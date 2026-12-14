\set ON_ERROR_STOP on
-- helpers -------------------------------------------------------------------
create function t_as(uid uuid, r text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(uid::text, ''), true);
  execute format('set local role %I', r);
end $$;
-- The scenarios run many "requests" inside one transaction; a real request is its own transaction, so the
-- transaction-local payment flag would be gone. Simulate that boundary here.
create function t_reset() returns void language plpgsql as $$
begin reset role; perform set_config('beresin.payment_rpc', '', true); perform set_config('beresin.warranty_rpc', '', true); end $$;
-- Since F6 a ticket/order is only completed through confirm_work_proof. These older scenarios test escrow rules,
-- not the proof flow, so they use this stand-in: a confirmed proof row plus the status change, as the owner.
create function t_complete(p_kind text, p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.work_proofs (booking_id, order_id, submitted_by, media_urls, action_notes, customer_confirmed_at)
  values (case when p_kind = 'booking' then p_id end, case when p_kind = 'order' then p_id end,
    '00000000-0000-0000-0000-00000000000a', array['x/y'], 'catatan uji untuk skenario escrow', now());
  perform set_config('beresin.warranty_rpc', 'on', true);
  if p_kind = 'booking' then update public.service_bookings set status = 'completed' where id = p_id;
  else update public.orders set status = 'delivered' where id = p_id; end if;
  perform set_config('beresin.warranty_rpc', '', true);
end $$;
create function t_assert(ok boolean, label text) returns void language plpgsql as $$
begin
  if ok is not true then raise exception 'FAIL: %', label; end if;
  raise notice 'ok   %', label;
end $$;
-- runs sql and passes only when it raises an error whose message contains `needle`
create function t_denied(stmt text, needle text, label text) returns void language plpgsql as $$
declare v_msg text;
begin
  begin
    execute stmt;
  exception when others then v_msg := sqlerrm;
  end;
  if v_msg is null then raise exception 'FAIL (no error): %', label; end if;
  if position(lower(needle) in lower(v_msg)) = 0 then raise exception 'FAIL (wrong error "%"): %', v_msg, label; end if;
  raise notice 'ok   % [%]', label, v_msg;
end $$;

-- passes when the statement either raises or (RLS filtering) changes no rows
create function t_noop(stmt text, label text) returns void language plpgsql as $$
declare v_rows bigint;
begin
  begin
    execute stmt;
    get diagnostics v_rows = row_count;
  exception when others then v_rows := 0;
  end;
  if v_rows <> 0 then raise exception 'FAIL (changed % rows): %', v_rows, label; end if;
  raise notice 'ok   % [no rows changed]', label;
end $$;

-- fixtures ------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'admin@x.id', '{"full_name":"Admin"}'),
  ('00000000-0000-0000-0000-0000000000c1', 'c1@x.id', '{"full_name":"Cust Satu"}'),
  ('00000000-0000-0000-0000-0000000000c2', 'c2@x.id', '{"full_name":"Cust Dua"}'),
  ('00000000-0000-0000-0000-0000000000b1', 't1@x.id', '{"full_name":"Tekno Satu"}'),
  ('00000000-0000-0000-0000-0000000000b2', 't2@x.id', '{"full_name":"Tekno Dua"}');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-00000000000a';
update public.profiles set role = 'technician' where id in ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000b2');
insert into public.spare_parts (id, module_type, sku, name, price, stock)
  values ('00000000-0000-0000-0000-0000000000d1', 'ram', 'RAM-T', 'RAM Test', 100000, 10);
insert into public.diagnostic_issues (id, module_type, title, estimated_cost_min, estimated_cost_max)
  values ('00000000-0000-0000-0000-0000000000e1', 'fan', 'Kipas bising', 50000, 150000);
