-- F6: work proof and digital warranty.
--
-- A job (a service ticket, or the delivery/installation of ordered parts) is only finished once the person who
-- did it has uploaded proof, and the customer has looked at that proof and confirmed. Confirming, in one
-- transaction: stamps the proof, issues a warranty card with a SHA-256 fingerprint of the evidence, queues the
-- fingerprint for blockchain anchoring, completes the ticket/order and releases the escrow held for it.
--
--   ticket: in_progress   -> (proof uploaded) -> menunggu_konfirmasi -> (customer confirms) -> completed
--   order:  shipped       -> (proof uploaded) -> menunggu_konfirmasi -> (customer confirms) -> delivered
--
-- ALTER TYPE ... ADD VALUE: as in the payment migration, the new value is only used inside plpgsql bodies and
-- behind ::text casts, never in constraints, policies or indexes of this transaction.

alter type public.booking_status add value if not exists 'menunggu_konfirmasi' after 'in_progress';
alter type public.order_status add value if not exists 'menunggu_konfirmasi' after 'shipped';

create type public.warranty_status as enum ('active', 'expired', 'claimed', 'void');
create type public.blockchain_status as enum ('pending', 'queued', 'confirmed', 'failed');

-- Parts carry their own warranty length; a service ticket (no part link) uses the 90 day default.
alter table public.spare_parts
  add column if not exists warranty_days integer not null default 90 check (warranty_days between 0 and 3650);

-- Tables -----------------------------------------------------------------------

create table public.work_proofs (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid references public.service_bookings (id) on delete restrict,
  order_id uuid references public.orders (id) on delete restrict,
  -- The ticket's technician. Null for an order: shop staff ship and install those parts.
  technician_id uuid references public.profiles (id) on delete restrict,
  submitted_by uuid not null references public.profiles (id) on delete restrict,
  -- Storage paths in the private 'work-proofs' bucket (bookings/<id>/<file> or orders/<id>/<file>), not URLs:
  -- a public URL would never expire, and a signed one is made when somebody looks.
  media_urls text[] not null,
  action_notes text not null,
  submitted_at timestamptz not null default now(),
  customer_confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (num_nonnulls(booking_id, order_id) = 1),
  check (cardinality(media_urls) between 1 and 10),
  check (char_length(btrim(action_notes)) between 20 and 2000)
);

create unique index work_proofs_booking_key on public.work_proofs (booking_id) where booking_id is not null;
create unique index work_proofs_order_key on public.work_proofs (order_id) where order_id is not null;
create index on public.work_proofs (technician_id);

create table public.warranties (
  -- The id is the public slug: /garansi/{id}. A random v4 UUID cannot be guessed.
  id uuid primary key default gen_random_uuid(),
  -- Easy to read out over the phone: BRS-2026-A1B2
  warranty_code text not null unique,
  work_proof_id uuid not null unique references public.work_proofs (id) on delete restrict,
  booking_id uuid references public.service_bookings (id) on delete restrict,
  order_id uuid references public.orders (id) on delete restrict,
  customer_id uuid not null references public.profiles (id) on delete restrict,
  technician_id uuid references public.profiles (id) on delete restrict,
  -- {"summary": "...", "laptop_model": "...", "modules": [...], "parts": [{"sku","name","quantity","warranty_days"}]}
  -- The summary is part of the hashed evidence, the rest is for display.
  device_info jsonb not null,
  issued_at timestamptz not null,
  -- 30 days after confirmation. Null for an order: no service was done, only parts were delivered.
  service_warranty_expires_at timestamptz,
  -- warranty_days of the part(s) after confirmation; the longest one when an order holds several parts.
  part_warranty_expires_at timestamptz not null,
  status public.warranty_status not null default 'active',
  proof_hash text not null check (proof_hash ~ '^[0-9a-f]{64}$'),
  blockchain_status public.blockchain_status not null default 'pending',
  tx_hash text check (tx_hash ~ '^0x[0-9a-f]{64}$'),
  block_number bigint check (block_number >= 0),
  block_timestamp timestamptz,
  -- 'mock' = no real chain was written (development). Only 'polygon-amoy' / 'polygon' are real transactions.
  blockchain_network text not null default 'polygon-amoy' check (blockchain_network in ('mock', 'polygon-amoy', 'polygon')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (num_nonnulls(booking_id, order_id) = 1),
  check (
    blockchain_status <> 'confirmed'
    or (tx_hash is not null and block_number is not null and block_timestamp is not null)
  )
);

create unique index warranties_booking_key on public.warranties (booking_id) where booking_id is not null;
create unique index warranties_order_key on public.warranties (order_id) where order_id is not null;
create index on public.warranties (customer_id);
create index on public.warranties (technician_id);
create index on public.warranties (blockchain_status) where blockchain_status in ('queued', 'failed');

create trigger work_proofs_updated_at before update on public.work_proofs
  for each row execute function public.set_updated_at();
create trigger warranties_updated_at before update on public.warranties
  for each row execute function public.set_updated_at();

-- Row level security -----------------------------------------------------------

alter table public.work_proofs enable row level security;
alter table public.warranties enable row level security;

-- Every write goes through the functions below; people only read.
create policy "Proof of own job, own work, or staff" on public.work_proofs
  for select to authenticated using (
    submitted_by = auth.uid()
    or technician_id = auth.uid()
    or public.is_staff()
    or exists (select 1 from public.service_bookings b where b.id = booking_id and b.user_id = auth.uid())
    or exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid())
  );
create policy "Own warranty, own work, or staff" on public.warranties
  for select to authenticated using (customer_id = auth.uid() or technician_id = auth.uid() or public.is_staff());

grant select on public.work_proofs, public.warranties to authenticated;
grant select on public.work_proofs, public.warranties to service_role;

-- An assigned technician opens the tickets handed to them. (Staff already can; technicians could not.)
create policy "Assigned technician reads ticket" on public.service_bookings
  for select to authenticated using (technician_id = auth.uid());

-- Status guards ----------------------------------------------------------------

-- 'menunggu_konfirmasi', 'completed' and 'delivered' mean "proof is in" / "customer confirmed". Only the
-- functions below may set them (they raise beresin.warranty_rpc for their own transaction); an admin clicking
-- through the API cannot skip the proof or the customer.
create function public.guard_work_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is not distinct from old.status then
    return new;
  end if;

  if new.status::text = 'menunggu_konfirmasi' then
    if coalesce(current_setting('beresin.warranty_rpc', true), '') <> 'on' then
      raise exception 'Status menunggu konfirmasi hanya diatur lewat unggah bukti kerja.' using errcode = 'P0001';
    end if;
  elsif new.status::text in ('completed', 'delivered') then
    if coalesce(current_setting('beresin.warranty_rpc', true), '') <> 'on' then
      raise exception 'Pekerjaan baru selesai setelah ada bukti kerja yang dikonfirmasi pelanggan.' using errcode = 'P0001';
    end if;
    if not exists (
      select 1 from public.work_proofs w
      where (w.booking_id = new.id or w.order_id = new.id) and w.customer_confirmed_at is not null
    ) then
      raise exception 'Belum ada bukti kerja yang dikonfirmasi pelanggan.' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

create trigger orders_work_guard before update of status on public.orders
  for each row execute function public.guard_work_status();
create trigger service_bookings_work_guard before update of status on public.service_bookings
  for each row execute function public.guard_work_status();

-- Evidence fingerprint ---------------------------------------------------------

-- One field of the canonical text: "label=<byte length>:<value>". The length prefix means no value, however
-- many line breaks it holds, can be mistaken for the next field. Byte length (not characters) so that
-- lib/blockchain/proof-hash.ts, which counts UTF-8 bytes, produces the identical text.
create function public.hash_field(p_label text, p_value text)
returns text
language sql
immutable
set search_path = ''
as $$
  select p_label || '=' || octet_length(convert_to(coalesce(p_value, ''), 'UTF8')) || ':' || coalesce(p_value, '');
$$;

-- SHA-256 over the order/ticket, device, action notes, proof files and confirmation time, in a fixed order.
-- Anyone can recompute it from the stored warranty to see that nothing was changed afterwards.
create function public.warranty_proof_hash(
  p_kind text, p_target uuid, p_customer uuid, p_technician uuid,
  p_device text, p_notes text, p_media text[], p_confirmed_at timestamptz
)
returns text
language sql
immutable
set search_path = ''
as $$
  select encode(
    sha256(convert_to(
      'beresin-warranty-v1' || E'\n'
      || public.hash_field('kind', p_kind) || E'\n'
      || public.hash_field('target', p_target::text) || E'\n'
      || public.hash_field('customer', p_customer::text) || E'\n'
      || public.hash_field('technician', coalesce(p_technician::text, '-')) || E'\n'
      || public.hash_field('device', p_device) || E'\n'
      || public.hash_field('notes', p_notes) || E'\n'
      || public.hash_field('media', (select coalesce(string_agg(m, ',' order by m collate "C"), '') from unnest(p_media) m)) || E'\n'
      || public.hash_field('confirmed_at', to_char(p_confirmed_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')),
      'UTF8'
    )),
    'hex'
  );
$$;

-- Technician / admin: submit proof ---------------------------------------------

-- Returns the proof id. Re-submitting while the customer has not confirmed yet replaces the earlier proof, so a
-- typo in the notes is not stuck. The files themselves are uploaded straight to Storage first (see the bucket
-- policies below); this function checks that every path belongs to this job and really exists.
create function public.submit_work_proof(p_kind text, p_target uuid, p_media text[], p_notes text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_status text;
  v_technician uuid;
  v_prefix text;
  v_media text[];
  v_path text;
  v_notes text := btrim(coalesce(p_notes, ''));
  v_existing public.work_proofs%rowtype;
  v_id uuid;
begin
  if v_user is null then
    raise exception 'Silakan masuk terlebih dahulu.' using errcode = '28000';
  end if;

  if p_kind = 'booking' then
    select status::text, technician_id into v_status, v_technician
    from public.service_bookings where id = p_target for update;
    if not found then
      raise exception 'Tiket tidak ditemukan.' using errcode = 'P0001';
    end if;
    if not (public.is_staff() or v_technician = v_user) then
      raise exception 'Kamu tidak bisa mengunggah bukti untuk tiket ini.' using errcode = '42501';
    end if;
    if v_status not in ('in_progress', 'menunggu_konfirmasi') then
      raise exception 'Bukti kerja hanya bisa diunggah saat tiket sedang dikerjakan.' using errcode = 'P0001';
    end if;
    v_prefix := 'bookings/' || p_target::text || '/';
  elsif p_kind = 'order' then
    if not public.is_staff() then
      raise exception 'Hanya admin yang bisa mengunggah bukti pengiriman pesanan.' using errcode = '42501';
    end if;
    select status::text into v_status from public.orders where id = p_target for update;
    if not found then
      raise exception 'Pesanan tidak ditemukan.' using errcode = 'P0001';
    end if;
    if v_status not in ('shipped', 'menunggu_konfirmasi') then
      raise exception 'Bukti hanya bisa diunggah untuk pesanan yang sudah dikirim.' using errcode = 'P0001';
    end if;
    v_technician := null;
    v_prefix := 'orders/' || p_target::text || '/';
  else
    raise exception 'Jenis pekerjaan tidak dikenal.' using errcode = 'P0001';
  end if;

  if char_length(v_notes) < 20 then
    raise exception 'Catatan tindakan minimal 20 karakter.' using errcode = 'P0001';
  end if;
  if char_length(v_notes) > 2000 then
    raise exception 'Catatan tindakan maksimal 2000 karakter.' using errcode = 'P0001';
  end if;

  select array_agg(distinct m order by m) into v_media from unnest(coalesce(p_media, '{}'::text[])) m;
  if v_media is null or cardinality(v_media) = 0 then
    raise exception 'Unggah minimal satu foto atau video bukti perangkat berfungsi.' using errcode = 'P0001';
  end if;
  if cardinality(v_media) > 10 then
    raise exception 'Maksimal 10 berkas bukti.' using errcode = 'P0001';
  end if;
  foreach v_path in array v_media loop
    if left(v_path, length(v_prefix)) <> v_prefix
       or position('/' in substr(v_path, length(v_prefix) + 1)) > 0
       or v_path like '%..%' then
      raise exception 'Berkas bukti tidak valid.' using errcode = 'P0001';
    end if;
    if not exists (select 1 from storage.objects o where o.bucket_id = 'work-proofs' and o.name = v_path) then
      raise exception 'Ada berkas bukti yang belum selesai diunggah. Coba lagi.' using errcode = 'P0001';
    end if;
  end loop;

  if p_kind = 'booking' then
    select * into v_existing from public.work_proofs where booking_id = p_target for update;
  else
    select * into v_existing from public.work_proofs where order_id = p_target for update;
  end if;

  if found then
    if v_existing.customer_confirmed_at is not null then
      raise exception 'Bukti ini sudah dikonfirmasi pelanggan.' using errcode = 'P0001';
    end if;
    update public.work_proofs
    set media_urls = v_media, action_notes = v_notes, submitted_by = v_user, technician_id = v_technician,
        submitted_at = now()
    where id = v_existing.id
    returning id into v_id;
  else
    insert into public.work_proofs (booking_id, order_id, technician_id, submitted_by, media_urls, action_notes)
    values (
      case when p_kind = 'booking' then p_target end,
      case when p_kind = 'order' then p_target end,
      v_technician, v_user, v_media, v_notes
    )
    returning id into v_id;
  end if;

  if v_status <> 'menunggu_konfirmasi' then
    perform set_config('beresin.warranty_rpc', 'on', true);
    if p_kind = 'booking' then
      update public.service_bookings set status = 'menunggu_konfirmasi' where id = p_target;
    else
      update public.orders set status = 'menunggu_konfirmasi' where id = p_target;
    end if;
    perform set_config('beresin.warranty_rpc', '', true);
  end if;
  return v_id;
end;
$$;

-- Escrow: the part of a full release that does not need an admin -------------------------------------

-- Same bookkeeping as release_escrow(.., 'full'), minus the admin check: the customer's confirmation is the
-- trigger here. Internal; the only caller is confirm_work_proof.
create function public.release_escrow_on_confirmation(p_target_kind text, p_target uuid, p_actor uuid, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ledger public.escrow_ledger%rowtype;
  v_remaining integer;
begin
  select * into v_ledger from public.escrow_ledger
  where (case when p_target_kind = 'booking' then booking_id else order_id end) = p_target
    and status in ('held', 'released_partial') and not needs_refund
  for update;
  if not found then
    return;
  end if;

  v_remaining := v_ledger.technician_amount - v_ledger.technician_released;
  update public.escrow_ledger
  set technician_released = technician_amount, status = 'released_full', released_at = now()
  where id = v_ledger.id;
  insert into public.escrow_movements (ledger_id, technician_id, kind, amount, technician_amount, actor_id, note)
  values (
    v_ledger.id, v_ledger.technician_id, 'release_full',
    v_remaining + v_ledger.platform_fee + v_ledger.part_amount, v_remaining, p_actor, p_note
  );
end;
$$;

-- Customer: confirm and receive the warranty -------------------------------------------

create function public.confirm_work_proof(p_kind text, p_target uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_status text;
  v_owner uuid;
  v_technician uuid;
  v_proof public.work_proofs%rowtype;
  v_existing uuid;
  v_now timestamptz := date_trunc('second', now());
  v_summary text;
  v_info jsonb;
  v_part_days integer := 90;
  v_hash text;
  v_code text;
  v_id uuid;
  v_tries integer := 0;
begin
  if v_user is null then
    raise exception 'Silakan masuk terlebih dahulu.' using errcode = '28000';
  end if;

  if p_kind = 'booking' then
    select user_id, technician_id, status::text into v_owner, v_technician, v_status
    from public.service_bookings where id = p_target for update;
  elsif p_kind = 'order' then
    select user_id, null::uuid, status::text into v_owner, v_technician, v_status
    from public.orders where id = p_target for update;
  else
    raise exception 'Jenis pekerjaan tidak dikenal.' using errcode = 'P0001';
  end if;
  if not found or v_owner is distinct from v_user then
    raise exception 'Data tidak ditemukan.' using errcode = 'P0001';
  end if;

  -- A second click (or a retry after a lost response) gets the same warranty back.
  select id into v_existing from public.warranties
  where (case when p_kind = 'booking' then booking_id else order_id end) = p_target;
  if found then
    return v_existing;
  end if;

  if v_status <> 'menunggu_konfirmasi' then
    raise exception 'Belum ada bukti kerja yang menunggu konfirmasimu.' using errcode = 'P0001';
  end if;

  select * into v_proof from public.work_proofs
  where (case when p_kind = 'booking' then booking_id else order_id end) = p_target for update;
  if not found or v_proof.customer_confirmed_at is not null then
    raise exception 'Belum ada bukti kerja yang menunggu konfirmasimu.' using errcode = 'P0001';
  end if;

  -- What the warranty covers, as plain text (hashed) and as structured data (shown).
  if p_kind = 'booking' then
    select
      'Servis ' || coalesce(m.brand || ' ' || m.name, 'laptop') || ': '
        || coalesce((
          select string_agg(i.title, '; ' order by i.title)
          from jsonb_array_elements(coalesce(b.diagnosis -> 'findings', '[]'::jsonb)) f
          join public.diagnostic_issues i on i.id::text = f ->> 'issueId'
        ), 'pemeriksaan menyeluruh'),
      jsonb_build_object(
        'laptop_model', m.brand || ' ' || m.name,
        'modules', coalesce((
          select jsonb_agg(distinct i.module_type::text)
          from jsonb_array_elements(coalesce(b.diagnosis -> 'findings', '[]'::jsonb)) f
          join public.diagnostic_issues i on i.id::text = f ->> 'issueId'
        ), '[]'::jsonb),
        'parts', '[]'::jsonb
      )
    into v_summary, v_info
    from public.service_bookings b left join public.laptop_models m on m.id = b.model_id
    where b.id = p_target;
  else
    select
      'Part: ' || coalesce(string_agg(sp.name || ' x' || oi.quantity || ' (' || sp.sku || ')', '; ' order by sp.sku, sp.name), '-'),
      jsonb_build_object(
        'laptop_model', null,
        'modules', coalesce(jsonb_agg(distinct sp.module_type::text), '[]'::jsonb),
        'parts', coalesce(jsonb_agg(jsonb_build_object(
          'sku', sp.sku, 'name', sp.name, 'quantity', oi.quantity, 'warranty_days', sp.warranty_days
        )), '[]'::jsonb)
      ),
      coalesce(max(sp.warranty_days), 90)
    into v_summary, v_info, v_part_days
    from public.order_items oi join public.spare_parts sp on sp.id = oi.spare_part_id
    where oi.order_id = p_target;
  end if;
  v_info := v_info || jsonb_build_object('summary', v_summary);

  v_hash := public.warranty_proof_hash(
    p_kind, p_target, v_user, v_technician, v_summary, v_proof.action_notes, v_proof.media_urls, v_now
  );

  update public.work_proofs set customer_confirmed_at = v_now where id = v_proof.id;

  -- BRS-<year>-<4 characters>; a clash is vanishingly rare, but is retried rather than failed.
  loop
    v_code := 'BRS-' || to_char(v_now at time zone 'Asia/Jakarta', 'YYYY') || '-'
      || upper(substr(md5(random()::text || clock_timestamp()::text || p_target::text), 1, 4));
    begin
      insert into public.warranties (
        warranty_code, work_proof_id, booking_id, order_id, customer_id, technician_id, device_info, issued_at,
        service_warranty_expires_at, part_warranty_expires_at, proof_hash, blockchain_status
      )
      values (
        v_code, v_proof.id,
        case when p_kind = 'booking' then p_target end, case when p_kind = 'order' then p_target end,
        v_user, v_technician, v_info, v_now,
        case when p_kind = 'booking' then v_now + interval '30 days' end,
        v_now + make_interval(days => v_part_days),
        v_hash, 'queued'
      )
      returning id into v_id;
      exit;
    exception when unique_violation then
      v_tries := v_tries + 1;
      if v_tries >= 5 or exists (select 1 from public.warranties where work_proof_id = v_proof.id) then
        raise;
      end if;
    end;
  end loop;

  perform set_config('beresin.warranty_rpc', 'on', true);
  if p_kind = 'booking' then
    update public.service_bookings set status = 'completed' where id = p_target;
  else
    update public.orders set status = 'delivered' where id = p_target;
  end if;
  perform set_config('beresin.warranty_rpc', '', true);

  perform public.release_escrow_on_confirmation(p_kind, p_target, v_user, 'Dikonfirmasi pelanggan, garansi ' || v_code);
  return v_id;
end;
$$;

-- Blockchain anchoring (server only) --------------------------------------------------------------

-- Called by the app's server with the service role after it wrote (or could not write) the fingerprint.
create function public.mark_warranty_anchored(
  p_warranty uuid, p_tx_hash text, p_block_number bigint, p_block_timestamp timestamptz, p_network text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.warranties
  set blockchain_status = 'confirmed', tx_hash = p_tx_hash, block_number = p_block_number,
      block_timestamp = p_block_timestamp, blockchain_network = p_network
  where id = p_warranty and blockchain_status <> 'confirmed';
end;
$$;

create function public.mark_warranty_anchor_failed(p_warranty uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.warranties set blockchain_status = 'failed'
  where id = p_warranty and blockchain_status in ('pending', 'queued');
end;
$$;

-- Public read ----------------------------------------------------------------------------------------

-- What anyone holding the link may see: no full names, no contact data, no file paths.
create function public.get_public_warranty(p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', w.id,
    'warranty_code', w.warranty_code,
    'kind', case when w.booking_id is not null then 'booking' else 'order' end,
    'status', w.status,
    'effective_status', case
      when w.status = 'active' and greatest(coalesce(w.service_warranty_expires_at, w.part_warranty_expires_at), w.part_warranty_expires_at) < now()
        then 'expired' else w.status::text end,
    'device_summary', w.device_info ->> 'summary',
    'issued_at', w.issued_at,
    'service_warranty_expires_at', w.service_warranty_expires_at,
    'part_warranty_expires_at', w.part_warranty_expires_at,
    'customer_initials', (
      select string_agg(upper(left(part, 1)) || '.', ' ')
      from unnest((string_to_array(btrim(coalesce(c.full_name, '')), ' '))[1:2]) part where part <> ''
    ),
    'technician_initials', (
      select string_agg(upper(left(part, 1)) || '.', ' ')
      from unnest((string_to_array(btrim(coalesce(t.full_name, '')), ' '))[1:2]) part where part <> ''
    ),
    'proof_hash', w.proof_hash,
    'blockchain_status', w.blockchain_status,
    'blockchain_network', w.blockchain_network,
    'tx_hash', w.tx_hash,
    'block_number', w.block_number,
    'block_timestamp', w.block_timestamp
  )
  from public.warranties w
  join public.profiles c on c.id = w.customer_id
  left join public.profiles t on t.id = w.technician_id
  where w.id = p_id;
$$;

-- Escrow functions that must know the new status ------------------------------------------------------

-- release_escrow: a ticket waiting for the customer's confirmation counts as "worked on", so a partial
-- release stays possible. refund_escrow: a ticket whose proof is disputed can still be refunded and cancelled.
create or replace function public.release_escrow(p_ledger uuid, p_mode text, p_amount integer default null, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ledger public.escrow_ledger%rowtype;
  v_parent_status text;
  v_remaining integer;
begin
  if not public.is_staff() then
    raise exception 'Hanya admin yang bisa merilis dana.' using errcode = '42501';
  end if;

  select * into v_ledger from public.escrow_ledger where id = p_ledger for update;
  if not found then
    raise exception 'Data escrow tidak ditemukan.' using errcode = 'P0001';
  end if;
  if v_ledger.status in ('released_full', 'refunded') then
    raise exception 'Dana ini sudah selesai diproses.' using errcode = 'P0001';
  end if;
  if v_ledger.needs_refund then
    raise exception 'Dana ini tidak terkait pesanan aktif. Hanya refund yang bisa dilakukan.' using errcode = 'P0001';
  end if;

  if v_ledger.order_id is not null then
    select status::text into v_parent_status from public.orders where id = v_ledger.order_id;
    if v_parent_status <> 'delivered' then
      raise exception 'Dana pesanan baru bisa dirilis setelah pesanan diterima.' using errcode = 'P0001';
    end if;
  else
    select status::text into v_parent_status from public.service_bookings where id = v_ledger.booking_id;
    if p_mode = 'full' and v_parent_status <> 'completed' then
      raise exception 'Rilis penuh baru bisa dilakukan setelah servis selesai.' using errcode = 'P0001';
    end if;
    if p_mode = 'partial' and v_parent_status not in ('in_progress', 'menunggu_konfirmasi', 'completed') then
      raise exception 'Rilis sebagian baru bisa dilakukan setelah servis dikerjakan.' using errcode = 'P0001';
    end if;
  end if;

  v_remaining := v_ledger.technician_amount - v_ledger.technician_released;

  if p_mode = 'partial' then
    if v_ledger.technician_amount = 0 then
      raise exception 'Tidak ada bagian teknisi untuk dirilis sebagian.' using errcode = 'P0001';
    end if;
    -- A partial release always leaves something behind; releasing the lot is the 'full' mode.
    if p_amount is null or p_amount < 1 or p_amount >= v_remaining then
      raise exception 'Jumlah rilis sebagian harus lebih dari 0 dan kurang dari sisa bagian teknisi.' using errcode = 'P0001';
    end if;
    update public.escrow_ledger
    set technician_released = technician_released + p_amount, status = 'released_partial'
    where id = v_ledger.id;
    insert into public.escrow_movements (ledger_id, technician_id, kind, amount, technician_amount, actor_id, note)
    values (v_ledger.id, v_ledger.technician_id, 'release_partial', p_amount, p_amount, auth.uid(), p_note);
  elsif p_mode = 'full' then
    update public.escrow_ledger
    set technician_released = technician_amount, status = 'released_full', released_at = now()
    where id = v_ledger.id;
    insert into public.escrow_movements (ledger_id, technician_id, kind, amount, technician_amount, actor_id, note)
    values (
      v_ledger.id, v_ledger.technician_id, 'release_full',
      v_remaining + v_ledger.platform_fee + v_ledger.part_amount, v_remaining, auth.uid(), p_note
    );
  else
    raise exception 'Mode rilis tidak dikenal.' using errcode = 'P0001';
  end if;
end;
$$;

create or replace function public.refund_escrow(p_ledger uuid, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ledger public.escrow_ledger%rowtype;
  v_parent_status text;
  v_refund integer;
begin
  if not public.is_staff() then
    raise exception 'Hanya admin yang bisa melakukan refund.' using errcode = '42501';
  end if;

  select * into v_ledger from public.escrow_ledger where id = p_ledger for update;
  if not found then
    raise exception 'Data escrow tidak ditemukan.' using errcode = 'P0001';
  end if;
  if v_ledger.status not in ('held', 'released_partial') then
    raise exception 'Dana ini sudah selesai diproses.' using errcode = 'P0001';
  end if;

  perform set_config('beresin.payment_rpc', 'on', true);

  -- A duplicate or late payment has no live order behind it, so there is nothing to cancel.
  if not v_ledger.needs_refund then
    if v_ledger.order_id is not null then
      select status::text into v_parent_status from public.orders where id = v_ledger.order_id for update;
      if v_parent_status in ('dibayar_escrow', 'paid') then
        update public.orders set status = 'cancelled' where id = v_ledger.order_id;
      elsif v_parent_status <> 'cancelled' then
        raise exception 'Pesanan sudah dikirim atau diterima. Refund tidak bisa dilakukan dari sini.' using errcode = 'P0001';
      end if;
    else
      select status::text into v_parent_status from public.service_bookings where id = v_ledger.booking_id for update;
      if v_parent_status in ('dibayar_escrow', 'in_progress', 'menunggu_konfirmasi') then
        update public.service_bookings set status = 'cancelled' where id = v_ledger.booking_id;
      elsif v_parent_status <> 'cancelled' then
        raise exception 'Servis sudah selesai. Refund tidak bisa dilakukan dari sini.' using errcode = 'P0001';
      end if;
    end if;
  end if;

  -- Whatever was already released to the technician stays with them.
  v_refund := v_ledger.total_amount - v_ledger.technician_released;
  update public.escrow_ledger
  set status = 'refunded', refunded_amount = v_refund, refunded_at = now(), needs_refund = false
  where id = v_ledger.id;
  insert into public.escrow_movements (ledger_id, technician_id, kind, amount, technician_amount, actor_id, note)
  values (
    v_ledger.id, v_ledger.technician_id, 'refund', v_refund,
    v_ledger.technician_amount - v_ledger.technician_released, auth.uid(), p_note
  );
end;
$$;

-- Work proof files ----------------------------------------------------------------------------------------

-- Private bucket; objects live under bookings/<ticket id>/<file> or orders/<order id>/<file>.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'work-proofs', 'work-proofs', false, 52428800,
  array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime']
)
on conflict (id) do nothing;

-- Who may touch a proof file, by its path. Writing: shop staff, or the ticket's technician while the ticket is
-- being worked on. Reading: those two plus the customer the job belongs to.
create function public.work_proof_path_access(p_name text, p_write boolean)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_parts text[] := string_to_array(p_name, '/');
  v_id uuid;
begin
  if coalesce(array_length(v_parts, 1), 0) <> 3
     or v_parts[1] not in ('bookings', 'orders')
     or v_parts[2] !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  v_id := v_parts[2]::uuid;

  if v_parts[1] = 'bookings' then
    return exists (
      select 1 from public.service_bookings b
      where b.id = v_id
        and case
          when p_write then (public.is_staff() or b.technician_id = auth.uid())
            and b.status::text in ('in_progress', 'menunggu_konfirmasi')
          else public.is_staff() or b.technician_id = auth.uid() or b.user_id = auth.uid()
        end
    );
  end if;
  return exists (
    select 1 from public.orders o
    where o.id = v_id
      and case
        when p_write then public.is_staff() and o.status::text in ('shipped', 'menunggu_konfirmasi')
        else public.is_staff() or o.user_id = auth.uid()
      end
  );
end;
$$;

create policy "Upload work proof files" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'work-proofs' and public.work_proof_path_access(name, true));
create policy "Read work proof files" on storage.objects
  for select to authenticated
  using (bucket_id = 'work-proofs' and public.work_proof_path_access(name, false));

-- Function privileges --------------------------------------------------------------------------------------

revoke execute on function public.submit_work_proof(text, uuid, text[], text) from public, anon;
grant execute on function public.submit_work_proof(text, uuid, text[], text) to authenticated;
revoke execute on function public.confirm_work_proof(text, uuid) from public, anon;
grant execute on function public.confirm_work_proof(text, uuid) to authenticated;
revoke execute on function public.work_proof_path_access(text, boolean) from public, anon;
grant execute on function public.work_proof_path_access(text, boolean) to authenticated;

-- Internal: only confirm_work_proof calls it.
revoke execute on function public.release_escrow_on_confirmation(text, uuid, uuid, text) from public, anon, authenticated;

-- The anchoring server (service role) is the only caller.
revoke execute on function public.mark_warranty_anchored(uuid, text, bigint, timestamptz, text) from public, anon, authenticated;
grant execute on function public.mark_warranty_anchored(uuid, text, bigint, timestamptz, text) to service_role;
revoke execute on function public.mark_warranty_anchor_failed(uuid) from public, anon, authenticated;
grant execute on function public.mark_warranty_anchor_failed(uuid) to service_role;

-- Pure helpers and the public lookup.
grant execute on function public.hash_field(text, text) to anon, authenticated;
grant execute on function public.warranty_proof_hash(text, uuid, uuid, uuid, text, text, text[], timestamptz) to anon, authenticated;
revoke execute on function public.get_public_warranty(uuid) from public;
grant execute on function public.get_public_warranty(uuid) to anon, authenticated;
