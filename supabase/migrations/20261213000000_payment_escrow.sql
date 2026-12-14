-- Online payment (Midtrans Snap) with an internal escrow ledger.
--
-- Money flow: a customer pays through Midtrans -> the order/booking becomes 'dibayar_escrow' and a 'held'
-- ledger row records the split -> an admin releases it (held -> released_partial -> released_full) or
-- refunds it -> the admin pays technicians out by hand and records the transfer.
--
-- Every write to these tables goes through the functions below. They run in one transaction each, so a
-- payment status and its ledger row can never disagree. Signed-in users get SELECT on their own rows only.
--
-- ALTER TYPE ... ADD VALUE: Postgres will not let a transaction use an enum value it just added, and a
-- migration runs as one transaction. The new value therefore appears only inside plpgsql bodies (planned on
-- first call, in a later transaction) or behind ::text casts, never in constraints, policies or indexes.

alter type public.order_status add value if not exists 'dibayar_escrow' after 'pending';
alter type public.booking_status add value if not exists 'dibayar_escrow' after 'confirmed';

create type public.escrow_status as enum ('held', 'released_partial', 'released_full', 'refunded');

-- Technicians ------------------------------------------------------------------

-- 'technician' has been in user_role since the first migration, but is_staff() only admits admins, so a
-- technician still opens nothing. They get their own, narrower door: rows that carry their id.
create function public.is_technician()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'technician'
  );
$$;

-- Admins assign the technician who handles a ticket. The column was never writable until now.
grant update (technician_id) on public.service_bookings to authenticated;

-- Tables -----------------------------------------------------------------------

-- One row per Snap checkout attempt. A payer who abandons one attempt and tries again gets a new row.
create table public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders (id) on delete restrict,
  booking_id uuid references public.service_bookings (id) on delete restrict,
  user_id uuid not null references public.profiles (id) on delete restrict,
  -- The technician at the time of payment, so the ledger split cannot lose its payee afterwards.
  technician_id uuid references public.profiles (id) on delete restrict,
  midtrans_order_id text not null unique,
  midtrans_transaction_id text,
  snap_token text,
  snap_redirect_url text,
  payment_type text,
  transaction_status text not null default 'pending' check (
    transaction_status in (
      'pending', 'authorize', 'capture', 'settlement', 'deny', 'cancel', 'expire', 'failure',
      'refund', 'partial_refund', 'chargeback', 'partial_chargeback'
    )
  ),
  fraud_status text,
  gross_amount integer not null check (gross_amount > 0),
  raw_webhook_payload jsonb,
  expires_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (num_nonnulls(order_id, booking_id) = 1)
);

-- At most one attempt can be open per order or ticket; a second click reuses it.
create unique index payment_transactions_open_order on public.payment_transactions (order_id)
  where paid_at is null and transaction_status in ('pending', 'authorize', 'capture');
create unique index payment_transactions_open_booking on public.payment_transactions (booking_id)
  where paid_at is null and transaction_status in ('pending', 'authorize', 'capture');
create index on public.payment_transactions (order_id);
create index on public.payment_transactions (booking_id);
create index on public.payment_transactions (user_id);

create table public.escrow_ledger (
  id uuid primary key default gen_random_uuid(),
  -- unique: a payment can be booked into escrow only once, however often Midtrans repeats itself.
  payment_transaction_id uuid not null unique references public.payment_transactions (id) on delete restrict,
  order_id uuid references public.orders (id) on delete restrict,
  booking_id uuid references public.service_bookings (id) on delete restrict,
  technician_id uuid references public.profiles (id) on delete restrict,
  status public.escrow_status not null default 'held',
  total_amount integer not null check (total_amount > 0),
  platform_fee integer not null check (platform_fee >= 0),
  technician_amount integer not null check (technician_amount >= 0),
  part_amount integer not null check (part_amount >= 0),
  -- How much of technician_amount has been released so far; the rest is still held.
  technician_released integer not null default 0,
  refunded_amount integer check (refunded_amount >= 0),
  -- Money arrived for an order that was already cancelled, or twice for one order: only a refund is allowed.
  needs_refund boolean not null default false,
  note text,
  held_at timestamptz not null default now(),
  released_at timestamptz,
  refunded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (num_nonnulls(order_id, booking_id) = 1),
  check (total_amount = platform_fee + technician_amount + part_amount),
  check (technician_amount = 0 or technician_id is not null),
  check (technician_released between 0 and technician_amount),
  check ((status = 'refunded') = (refunded_amount is not null)),
  check (
    (status = 'held' and technician_released = 0)
    or (status = 'released_partial' and technician_released > 0 and technician_released < technician_amount)
    or (status = 'released_full' and technician_released = technician_amount)
    or status = 'refunded'
  )
);

create index on public.escrow_ledger (technician_id);
create index on public.escrow_ledger (status);
create index on public.escrow_ledger (order_id);
create index on public.escrow_ledger (booking_id);

-- Append-only history of what happened to each ledger row. `amount` is what left the pot in that step,
-- `technician_amount` the technician's share of it (for a refund: the held share that was taken back).
create table public.escrow_movements (
  id uuid primary key default gen_random_uuid(),
  ledger_id uuid not null references public.escrow_ledger (id) on delete restrict,
  technician_id uuid references public.profiles (id) on delete restrict,
  kind text not null check (kind in ('held', 'release_partial', 'release_full', 'refund')),
  amount integer not null check (amount >= 0),
  technician_amount integer not null default 0 check (technician_amount >= 0),
  actor_id uuid references public.profiles (id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);

create index on public.escrow_movements (ledger_id);
create index on public.escrow_movements (technician_id);

-- A transfer an admin made to a technician by hand. proof_url is the object path inside the private
-- 'payout-proofs' bucket (read it through a signed URL), not a public link.
create table public.technician_payouts (
  id uuid primary key default gen_random_uuid(),
  technician_id uuid not null references public.profiles (id) on delete restrict,
  amount integer not null check (amount > 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'cancelled')),
  proof_url text,
  note text check (char_length(note) <= 500),
  processed_by uuid references public.profiles (id) on delete set null,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  check (status <> 'paid' or (proof_url is not null and processed_at is not null))
);

create index on public.technician_payouts (technician_id);

create trigger payment_transactions_updated_at before update on public.payment_transactions
  for each row execute function public.set_updated_at();
create trigger escrow_ledger_updated_at before update on public.escrow_ledger
  for each row execute function public.set_updated_at();

-- Row level security -----------------------------------------------------------

alter table public.payment_transactions enable row level security;
alter table public.escrow_ledger enable row level security;
alter table public.escrow_movements enable row level security;
alter table public.technician_payouts enable row level security;

create policy "Own payments or staff can read" on public.payment_transactions
  for select to authenticated using (user_id = auth.uid() or public.is_staff());
create policy "Own ledger or staff can read" on public.escrow_ledger
  for select to authenticated using (technician_id = auth.uid() or public.is_staff());
create policy "Own movements or staff can read" on public.escrow_movements
  for select to authenticated using (technician_id = auth.uid() or public.is_staff());
create policy "Own payouts or staff can read" on public.technician_payouts
  for select to authenticated using (technician_id = auth.uid() or public.is_staff());

grant usage on schema public to service_role;
-- raw_webhook_payload stays out: it holds card masks and virtual account numbers. Only the webhook reads it.
grant select (
  id, order_id, booking_id, user_id, technician_id, midtrans_order_id, midtrans_transaction_id, snap_token,
  snap_redirect_url, payment_type, transaction_status, fraud_status, gross_amount, expires_at, paid_at,
  created_at, updated_at
) on public.payment_transactions to authenticated;
grant select on public.escrow_ledger, public.escrow_movements, public.technician_payouts to authenticated;
-- The webhook looks the attempt up before it calls apply_midtrans_notification.
grant select on public.payment_transactions to service_role;

-- Status guards ----------------------------------------------------------------

-- 'dibayar_escrow' (and the legacy 'paid') mean "money is in escrow". Only the payment functions below may
-- say so: they set beresin.payment_rpc for the length of their transaction. Without that, an admin could
-- mark an order paid through the API and no ledger row would exist for it.
create function public.guard_payment_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status
     and new.status::text in ('dibayar_escrow', 'paid')
     and coalesce(current_setting('beresin.payment_rpc', true), '') <> 'on' then
    raise exception 'Status dibayar hanya bisa diubah oleh sistem pembayaran.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create function public.guard_order_flow()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status
     and new.status::text in ('shipped', 'delivered')
     and old.status::text = 'pending' then
    raise exception 'Pesanan belum dibayar, jadi belum bisa dikirim.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- A ticket with a quote is paid into escrow before work starts. Tickets without one (no fault was reported,
-- so the price is set after the inspection) can still go straight to work.
create function public.guard_booking_flow()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status
     and new.status::text = 'in_progress'
     and old.status::text = 'confirmed'
     and coalesce(new.estimated_cost, 0) > 0 then
    raise exception 'Tiket ini harus dibayar (escrow) sebelum dikerjakan.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- Cancelling an order or ticket whose money sits in escrow must go through refund_escrow, otherwise the stock
-- would come back (or the work stop) while the ledger still says "held".
create function public.guard_escrow_cancel()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status::text = 'cancelled' and old.status::text <> 'cancelled'
     and coalesce(current_setting('beresin.payment_rpc', true), '') <> 'on'
     and exists (
       select 1 from public.escrow_ledger l
       where (l.order_id = old.id or l.booking_id = old.id)
         and l.status in ('held', 'released_partial')
     ) then
    raise exception 'Dana sudah di escrow. Batalkan lewat refund di halaman Escrow.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger orders_escrow_cancel_guard before update of status on public.orders
  for each row execute function public.guard_escrow_cancel();
create trigger service_bookings_escrow_cancel_guard before update of status on public.service_bookings
  for each row execute function public.guard_escrow_cancel();

create trigger orders_payment_guard before update of status on public.orders
  for each row execute function public.guard_payment_status();
create trigger orders_flow_guard before update of status on public.orders
  for each row execute function public.guard_order_flow();
create trigger service_bookings_payment_guard before update of status on public.service_bookings
  for each row execute function public.guard_payment_status();
create trigger service_bookings_flow_guard before update of status on public.service_bookings
  for each row execute function public.guard_booking_flow();

-- Only real technicians can be assigned, and not once money for the ticket is on its way.
create function public.validate_booking_technician()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.technician_id is not distinct from old.technician_id then
    return new;
  end if;
  if new.technician_id is not null and not exists (
    select 1 from public.profiles where id = new.technician_id and role = 'technician'
  ) then
    raise exception 'Pengguna yang dipilih bukan teknisi.' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.payment_transactions t
    where t.booking_id = new.id
      and (t.paid_at is null and t.transaction_status in ('pending', 'authorize', 'capture'))
  ) or exists (
    select 1 from public.escrow_ledger l where l.booking_id = new.id and l.status <> 'refunded'
  ) then
    raise exception 'Teknisi tidak bisa diganti setelah pembayaran dimulai.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger service_bookings_technician before update of technician_id on public.service_bookings
  for each row execute function public.validate_booking_technician();

-- The order trigger gains the new state: paying stamps paid_at, and cancelling an order that is in escrow
-- gives its stock back, exactly like a plain 'paid' one.
create or replace function public.handle_order_status()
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

  if new.status::text in ('paid', 'dibayar_escrow') and new.paid_at is null then
    new.paid_at := now();
  end if;

  -- place_order reserved the stock; a cancellation before shipping gives it back.
  if new.status = 'cancelled' and old.status::text in ('pending', 'paid', 'dibayar_escrow') then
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

-- Customer: start or resume a payment ------------------------------------------

-- The amount comes from the database, never from the browser. An order must still be unpaid; a ticket must
-- be confirmed, have a technician and a quote. A second call while an attempt is open returns that attempt.
create function public.create_payment_transaction(p_kind text, p_target uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_order public.orders%rowtype;
  v_booking public.service_bookings%rowtype;
  v_tx public.payment_transactions%rowtype;
  v_amount integer;
  v_technician uuid;
  v_id uuid;
  v_midtrans_order_id text;
begin
  if v_user is null then
    raise exception 'Silakan masuk terlebih dahulu.' using errcode = '28000';
  end if;

  -- Locking the row serialises two clicks on "Bayar sekarang".
  if p_kind = 'order' then
    select * into v_order from public.orders where id = p_target and user_id = v_user for update;
    if not found then
      raise exception 'Pesanan tidak ditemukan.' using errcode = 'P0001';
    end if;
    if v_order.status::text <> 'pending' then
      raise exception 'Pesanan ini tidak sedang menunggu pembayaran.' using errcode = 'P0001';
    end if;
    v_amount := v_order.total_amount;
  elsif p_kind = 'booking' then
    select * into v_booking from public.service_bookings where id = p_target and user_id = v_user for update;
    if not found then
      raise exception 'Tiket servis tidak ditemukan.' using errcode = 'P0001';
    end if;
    if v_booking.status::text <> 'confirmed' then
      raise exception 'Tiket ini belum bisa dibayar. Tunggu konfirmasi dari kami.' using errcode = 'P0001';
    end if;
    if v_booking.technician_id is null then
      raise exception 'Teknisi untuk tiket ini belum ditugaskan.' using errcode = 'P0001';
    end if;
    if coalesce(v_booking.estimated_cost, 0) <= 0 then
      raise exception 'Tiket ini belum punya biaya yang bisa dibayar.' using errcode = 'P0001';
    end if;
    v_amount := v_booking.estimated_cost;
    v_technician := v_booking.technician_id;
  else
    raise exception 'Jenis pembayaran tidak dikenal.' using errcode = 'P0001';
  end if;

  select * into v_tx from public.payment_transactions t
  where t.paid_at is null
    and t.transaction_status in ('pending', 'authorize', 'capture')
    and ((p_kind = 'order' and t.order_id = p_target) or (p_kind = 'booking' and t.booking_id = p_target));
  if found then
    if v_tx.expires_at is not null and v_tx.expires_at <= now() then
      -- Midtrans will report the expiry as well; settling later still wins (see apply_midtrans_notification).
      update public.payment_transactions set transaction_status = 'expire' where id = v_tx.id;
    else
      return jsonb_build_object(
        'payment_id', v_tx.id,
        'midtrans_order_id', v_tx.midtrans_order_id,
        'gross_amount', v_tx.gross_amount,
        'snap_token', v_tx.snap_token,
        'snap_redirect_url', v_tx.snap_redirect_url
      );
    end if;
  end if;

  v_id := gen_random_uuid();
  v_midtrans_order_id := 'BRS-' || replace(v_id::text, '-', '');
  insert into public.payment_transactions (id, order_id, booking_id, user_id, technician_id, midtrans_order_id, gross_amount)
  values (
    v_id,
    case when p_kind = 'order' then p_target end,
    case when p_kind = 'booking' then p_target end,
    v_user,
    v_technician,
    v_midtrans_order_id,
    v_amount
  );

  return jsonb_build_object(
    'payment_id', v_id,
    'midtrans_order_id', v_midtrans_order_id,
    'gross_amount', v_amount,
    'snap_token', null,
    'snap_redirect_url', null
  );
end;
$$;

create function public.attach_snap_token(p_payment uuid, p_token text, p_redirect_url text, p_expires_at timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.payment_transactions
  set snap_token = p_token, snap_redirect_url = p_redirect_url, expires_at = p_expires_at
  where id = p_payment and user_id = auth.uid() and snap_token is null and transaction_status = 'pending';
  if not found then
    raise exception 'Transaksi pembayaran tidak ditemukan.' using errcode = 'P0001';
  end if;
end;
$$;

-- Midtrans refused to issue a token, so nothing can ever be paid on this attempt: free the slot for a retry.
create function public.fail_payment_attempt(p_payment uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.payment_transactions
  set transaction_status = 'failure'
  where id = p_payment and user_id = auth.uid() and snap_token is null and transaction_status = 'pending';
end;
$$;

-- Midtrans webhook ---------------------------------------------------------------

-- The one function that moves a payment forward. The route handler has already verified the signature and
-- decided the outcome ('paid' | 'failed' | 'pending' | 'ignored') and the split; this applies it atomically.
--
-- Idempotent: the attempt row is locked, a repeat of the same event changes nothing, a stale event (a
-- 'pending' after 'settlement') cannot step the state back, and the ledger row is unique per payment.
-- Returns what happened: paid, failed, pending, duplicate, recorded, ignored, unknown_order, amount_mismatch.
create function public.apply_midtrans_notification(
  p_midtrans_order_id text,
  p_outcome text,
  p_transaction_status text,
  p_fraud_status text,
  p_payment_type text,
  p_midtrans_transaction_id text,
  p_gross_amount integer,
  p_payload jsonb,
  p_platform_fee integer,
  p_technician_amount integer,
  p_part_amount integer
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tx public.payment_transactions%rowtype;
  v_parent_status text;
  v_note text;
  v_ledger uuid;
begin
  if p_outcome not in ('paid', 'failed', 'pending', 'ignored') then
    raise exception 'Hasil notifikasi tidak dikenal: %', p_outcome using errcode = 'P0001';
  end if;

  select * into v_tx from public.payment_transactions where midtrans_order_id = p_midtrans_order_id for update;
  if not found then
    return 'unknown_order';
  end if;
  if p_gross_amount is distinct from v_tx.gross_amount then
    return 'amount_mismatch';
  end if;

  perform set_config('beresin.payment_rpc', 'on', true);

  -- Already paid: nothing may undo or repeat the money movement.
  if v_tx.paid_at is not null then
    if p_outcome = 'ignored' and v_tx.transaction_status is distinct from p_transaction_status then
      -- A refund or chargeback made on the Midtrans side. Keep the trail; the admin settles it by hand.
      update public.payment_transactions
      set transaction_status = p_transaction_status, raw_webhook_payload = p_payload
      where id = v_tx.id;
      update public.escrow_ledger
      set note = 'Midtrans melaporkan ' || p_transaction_status || '. Periksa dashboard Midtrans.'
      where payment_transaction_id = v_tx.id;
      return 'recorded';
    end if;
    return 'duplicate';
  end if;

  if p_outcome = 'ignored' then
    return 'ignored';
  end if;

  if p_outcome = 'pending' then
    -- cancel / expire are final, so a late "pending" is stale.
    if v_tx.transaction_status in ('cancel', 'expire', 'failure') then
      return 'duplicate';
    end if;
    if v_tx.transaction_status = p_transaction_status
       and v_tx.fraud_status is not distinct from p_fraud_status
       and v_tx.payment_type is not distinct from coalesce(p_payment_type, v_tx.payment_type) then
      return 'duplicate';
    end if;
    update public.payment_transactions
    set transaction_status = p_transaction_status,
        fraud_status = p_fraud_status,
        payment_type = coalesce(p_payment_type, payment_type),
        midtrans_transaction_id = coalesce(p_midtrans_transaction_id, midtrans_transaction_id),
        raw_webhook_payload = p_payload
    where id = v_tx.id;
    return 'pending';
  end if;

  if p_outcome = 'failed' then
    if v_tx.transaction_status = p_transaction_status or v_tx.transaction_status in ('cancel', 'expire') then
      return 'duplicate';
    end if;
    update public.payment_transactions
    set transaction_status = p_transaction_status,
        fraud_status = p_fraud_status,
        payment_type = coalesce(p_payment_type, payment_type),
        midtrans_transaction_id = coalesce(p_midtrans_transaction_id, midtrans_transaction_id),
        raw_webhook_payload = p_payload
    where id = v_tx.id;

    -- Unpaid order and no other attempt left: cancel it. The order trigger returns the reserved stock, and it
    -- fires once, because the update only matches while the order is still 'pending'.
    -- A ticket is not cancelled; the customer can simply start another payment.
    if v_tx.order_id is not null and not exists (
      select 1 from public.payment_transactions o
      where o.order_id = v_tx.order_id and o.id <> v_tx.id
        and o.paid_at is null and o.transaction_status in ('pending', 'authorize', 'capture')
    ) then
      update public.orders set status = 'cancelled' where id = v_tx.order_id and status = 'pending';
    end if;
    return 'failed';
  end if;

  -- p_outcome = 'paid'
  if p_platform_fee < 0 or p_technician_amount < 0 or p_part_amount < 0
     or p_platform_fee + p_technician_amount + p_part_amount <> v_tx.gross_amount then
    raise exception 'Pembagian dana tidak sama dengan jumlah pembayaran.' using errcode = 'P0001';
  end if;
  if p_technician_amount > 0 and v_tx.technician_id is null then
    raise exception 'Bagian teknisi tanpa teknisi.' using errcode = 'P0001';
  end if;

  update public.payment_transactions
  set transaction_status = p_transaction_status,
      fraud_status = p_fraud_status,
      payment_type = coalesce(p_payment_type, payment_type),
      midtrans_transaction_id = coalesce(p_midtrans_transaction_id, midtrans_transaction_id),
      raw_webhook_payload = p_payload,
      paid_at = now()
  where id = v_tx.id;

  if v_tx.order_id is not null then
    select status::text into v_parent_status from public.orders where id = v_tx.order_id for update;
    if v_parent_status = 'pending' then
      update public.orders set status = 'dibayar_escrow' where id = v_tx.order_id;
    elsif v_parent_status = 'cancelled' then
      v_note := 'Pesanan sudah dibatalkan saat dana masuk. Dana perlu dikembalikan ke pelanggan.';
    else
      v_note := 'Pesanan ini sudah punya pembayaran lain (status ' || v_parent_status || '). Dana ganda perlu dikembalikan.';
    end if;
  else
    select status::text into v_parent_status from public.service_bookings where id = v_tx.booking_id for update;
    if v_parent_status = 'confirmed' then
      update public.service_bookings set status = 'dibayar_escrow' where id = v_tx.booking_id;
    elsif v_parent_status = 'cancelled' then
      v_note := 'Tiket sudah dibatalkan saat dana masuk. Dana perlu dikembalikan ke pelanggan.';
    else
      v_note := 'Tiket ini sudah punya pembayaran lain (status ' || v_parent_status || '). Dana ganda perlu dikembalikan.';
    end if;
  end if;

  insert into public.escrow_ledger (
    payment_transaction_id, order_id, booking_id, technician_id,
    total_amount, platform_fee, technician_amount, part_amount, needs_refund, note
  )
  values (
    v_tx.id, v_tx.order_id, v_tx.booking_id, v_tx.technician_id,
    v_tx.gross_amount, p_platform_fee, p_technician_amount, p_part_amount, v_note is not null, v_note
  )
  on conflict (payment_transaction_id) do nothing
  returning id into v_ledger;

  if v_ledger is not null then
    insert into public.escrow_movements (ledger_id, technician_id, kind, amount, technician_amount)
    values (v_ledger, v_tx.technician_id, 'held', v_tx.gross_amount, p_technician_amount);
  end if;
  return 'paid';
end;
$$;

-- Admin: release and refund ----------------------------------------------------------

-- 'partial' releases p_amount of the technician's share once work has started; 'full' releases everything
-- that is left once the order was delivered or the ticket completed. The platform fee and the part amount
-- belong to the shop and are recognised on the full release.
create function public.release_escrow(p_ledger uuid, p_mode text, p_amount integer default null, p_note text default null)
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
    if p_mode = 'partial' and v_parent_status not in ('in_progress', 'completed') then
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

-- Marks what is still held as refunded. The refund itself is paid back through Midtrans by hand; this keeps
-- the books and, when the order or ticket is still open, cancels it (an order gives its stock back).
create function public.refund_escrow(p_ledger uuid, p_note text default null)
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
      if v_parent_status in ('dibayar_escrow', 'in_progress') then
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

-- Technician balances and payouts ------------------------------------------------------

-- held: the technician's share still in escrow. available: released but not yet paid out. Payouts count as
-- soon as they are recorded, pending or paid, so the same money cannot be paid out twice.
create function public.compute_technician_balance(p_technician uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'held', coalesce((
      select sum(l.technician_amount - l.technician_released)::integer from public.escrow_ledger l
      where l.technician_id = p_technician and l.status in ('held', 'released_partial') and not l.needs_refund
    ), 0),
    'available', coalesce((
      select sum(l.technician_released)::integer from public.escrow_ledger l where l.technician_id = p_technician
    ), 0) - coalesce((
      select sum(p.amount)::integer from public.technician_payouts p
      where p.technician_id = p_technician and p.status in ('pending', 'paid')
    ), 0),
    'paid_out', coalesce((
      select sum(p.amount)::integer from public.technician_payouts p
      where p.technician_id = p_technician and p.status = 'paid'
    ), 0)
  );
$$;

create function public.technician_balance(p_technician uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_technician is distinct from auth.uid() and not public.is_staff() then
    raise exception 'Saldo ini bukan milikmu.' using errcode = '42501';
  end if;
  return public.compute_technician_balance(p_technician);
end;
$$;

-- Records a transfer the admin has already made. The balance is re-read under a per-technician lock, so two
-- admins cannot both pay out the same money.
create function public.record_technician_payout(p_technician uuid, p_amount integer, p_proof_url text, p_note text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_available integer;
  v_id uuid;
begin
  if not public.is_staff() then
    raise exception 'Hanya admin yang bisa mencatat pencairan.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles where id = p_technician and role = 'technician') then
    raise exception 'Penerima bukan teknisi.' using errcode = 'P0001';
  end if;
  if p_amount is null or p_amount < 1 then
    raise exception 'Jumlah pencairan tidak valid.' using errcode = 'P0001';
  end if;
  if coalesce(btrim(p_proof_url), '') = '' then
    raise exception 'Bukti transfer wajib diunggah.' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_technician::text, 0));
  v_available := (public.compute_technician_balance(p_technician) ->> 'available')::integer;
  if p_amount > v_available then
    raise exception 'Jumlah melebihi saldo tersedia teknisi.' using errcode = 'P0001';
  end if;

  insert into public.technician_payouts (technician_id, amount, status, proof_url, note, processed_by, processed_at)
  values (p_technician, p_amount, 'paid', p_proof_url, nullif(btrim(p_note), ''), auth.uid(), now())
  returning id into v_id;
  return v_id;
end;
$$;

-- Function privileges --------------------------------------------------------------------

revoke execute on function public.is_technician() from public, anon;
grant execute on function public.is_technician() to authenticated;

revoke execute on function public.create_payment_transaction(text, uuid) from public, anon;
grant execute on function public.create_payment_transaction(text, uuid) to authenticated;
revoke execute on function public.attach_snap_token(uuid, text, text, timestamptz) from public, anon;
grant execute on function public.attach_snap_token(uuid, text, text, timestamptz) to authenticated;
revoke execute on function public.fail_payment_attempt(uuid) from public, anon;
grant execute on function public.fail_payment_attempt(uuid) to authenticated;

revoke execute on function public.release_escrow(uuid, text, integer, text) from public, anon;
grant execute on function public.release_escrow(uuid, text, integer, text) to authenticated;
revoke execute on function public.refund_escrow(uuid, text) from public, anon;
grant execute on function public.refund_escrow(uuid, text) to authenticated;
revoke execute on function public.technician_balance(uuid) from public, anon;
grant execute on function public.technician_balance(uuid) to authenticated;
revoke execute on function public.record_technician_payout(uuid, integer, text, text) from public, anon;
grant execute on function public.record_technician_payout(uuid, integer, text, text) to authenticated;

-- The webhook is the only caller, with the service role. A signed-in user must never reach it.
revoke execute on function public.apply_midtrans_notification(
  text, text, text, text, text, text, integer, jsonb, integer, integer, integer
) from public, anon, authenticated;
grant execute on function public.apply_midtrans_notification(
  text, text, text, text, text, text, integer, jsonb, integer, integer, integer
) to service_role;

-- Internal helper for the two functions above; nobody calls it directly.
revoke execute on function public.compute_technician_balance(uuid) from public, anon, authenticated;

-- Payout proofs ------------------------------------------------------------------------------

-- Private bucket. Objects live under <technician id>/<file>, so a technician can open their own proofs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'payout-proofs', 'payout-proofs', false, 5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do nothing;

create policy "Admins manage payout proofs" on storage.objects
  for all to authenticated
  using (bucket_id = 'payout-proofs' and public.is_staff())
  with check (bucket_id = 'payout-proofs' and public.is_staff());
create policy "Technicians read their own payout proofs" on storage.objects
  for select to authenticated
  using (bucket_id = 'payout-proofs' and (storage.foldername(name))[1] = auth.uid()::text);
