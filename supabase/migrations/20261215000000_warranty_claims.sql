-- F7: public warranty verification and warranty claims.
--
-- A customer who sees the same fault come back inside the warranty files a claim (a description and, ideally, photos or
-- a video). The warranty card turns 'claimed', the technician and admins get a notification, and one of them reviews it:
--   submitted -> reviewing -> approved_rework -> resolved   (a free repeat service ticket is created on approval)
--                          \-> rejected                     (the warranty goes back to 'active')
-- Everything writes through the functions below; people only read.

create type public.warranty_claim_status as enum ('submitted', 'reviewing', 'approved_rework', 'rejected', 'resolved');

-- Tables -----------------------------------------------------------------------

create table public.warranty_claims (
  id uuid primary key default gen_random_uuid(),
  warranty_id uuid not null references public.warranties (id) on delete restrict,
  claimant_id uuid not null references auth.users (id) on delete restrict,
  complaint_description text not null,
  -- Paths in the private 'claim-evidence' bucket (<warranty id>/<file>), not URLs.
  evidence_urls text[] not null default '{}',
  status public.warranty_claim_status not null default 'submitted',
  -- The free repeat service ticket created when the claim is approved.
  rework_booking_id uuid references public.service_bookings (id) on delete restrict,
  technician_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (char_length(btrim(complaint_description)) between 20 and 2000),
  check (cardinality(evidence_urls) <= 10),
  check (technician_notes is null or char_length(technician_notes) <= 2000)
);

-- One claim in progress per warranty; a finished claim (rejected or resolved) does not block a later one.
create unique index warranty_claims_open_key on public.warranty_claims (warranty_id)
  where status in ('submitted', 'reviewing', 'approved_rework');
create index on public.warranty_claims (warranty_id);
create index on public.warranty_claims (claimant_id);
create index on public.warranty_claims (rework_booking_id) where rework_booking_id is not null;
create index on public.warranty_claims (status) where status in ('submitted', 'reviewing', 'approved_rework');

create trigger warranty_claims_updated_at before update on public.warranty_claims
  for each row execute function public.set_updated_at();

-- A small inbox for staff (and any later use). Rows are only created by the triggers below.
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('warranty_claim')),
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index on public.notifications (user_id, created_at desc);
create index on public.notifications (user_id) where read_at is null;

-- Row level security -----------------------------------------------------------

alter table public.warranty_claims enable row level security;
alter table public.notifications enable row level security;

create policy "Own claim, own work, or staff" on public.warranty_claims
  for select to authenticated using (
    claimant_id = auth.uid()
    or public.is_staff()
    or exists (select 1 from public.warranties w where w.id = warranty_id and w.technician_id = auth.uid())
  );

create policy "Own notifications" on public.notifications
  for select to authenticated using (user_id = auth.uid());
create policy "Mark own notifications read" on public.notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

revoke all on public.warranty_claims, public.notifications from anon, authenticated;
grant select on public.warranty_claims to authenticated, service_role;
grant select on public.notifications to authenticated, service_role;
-- The only column a person may change on a notification.
grant update (read_at) on public.notifications to authenticated;

-- Claim filed: warranty -> 'claimed', notify the technician and every admin ---------------------------

create function public.on_warranty_claim_filed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
  v_technician uuid;
begin
  update public.warranties set status = 'claimed' where id = new.warranty_id
  returning warranty_code, technician_id into v_code, v_technician;

  insert into public.notifications (user_id, kind, title, body, link)
  select p.id, 'warranty_claim', 'Klaim garansi baru',
         'Garansi ' || v_code || ' diklaim: ' || left(btrim(new.complaint_description), 140),
         case when p.role = 'admin' then '/admin/claims' else '/technician' end
  from public.profiles p
  where p.role = 'admin' or p.id = v_technician;

  return new;
end;
$$;

create trigger warranty_claims_filed after insert on public.warranty_claims
  for each row execute function public.on_warranty_claim_filed();

-- The repeat service finishes (or is cancelled): the claim follows it --------------------------------

create function public.on_rework_booking_closed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_claim record;
begin
  for v_claim in
    select id, warranty_id from public.warranty_claims
    where rework_booking_id = new.id and status = 'approved_rework'
    for update
  loop
    if new.status::text = 'completed' then
      update public.warranty_claims set status = 'resolved' where id = v_claim.id;
      -- Back to normal: the dates decide when it ends, and a new claim is possible while they last.
      update public.warranties set status = 'active' where id = v_claim.warranty_id and status = 'claimed';
    else
      -- Cancelled before it happened: the claim is open again so staff can decide once more.
      update public.warranty_claims set status = 'reviewing' where id = v_claim.id;
    end if;
  end loop;
  return new;
end;
$$;

create trigger service_bookings_rework_closed after update of status on public.service_bookings
  for each row
  when (new.status::text in ('completed', 'cancelled') and old.status is distinct from new.status)
  execute function public.on_rework_booking_closed();

-- Claim evidence storage ---------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'claim-evidence', 'claim-evidence', false, 52428800,
  array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime']
)
on conflict (id) do nothing;

-- A warranty that can still take a claim: active, and at least one of its two periods has not ended.
create function public.warranty_claimable(p_status public.warranty_status, p_service timestamptz, p_part timestamptz)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_status = 'active' and greatest(coalesce(p_service, p_part), p_part) >= now();
$$;

-- Files live at <warranty id>/<file>. Writing: the warranty's customer, while it can still take a claim.
-- Reading: that customer, the warranty's technician and admins.
create function public.claim_evidence_path_access(p_name text, p_write boolean)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_parts text[] := string_to_array(p_name, '/');
begin
  if coalesce(array_length(v_parts, 1), 0) <> 2
     or v_parts[1] !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;

  return exists (
    select 1 from public.warranties w
    where w.id = v_parts[1]::uuid
      and case
        when p_write then w.customer_id = auth.uid()
          and public.warranty_claimable(w.status, w.service_warranty_expires_at, w.part_warranty_expires_at)
        else w.customer_id = auth.uid() or w.technician_id = auth.uid() or public.is_staff()
      end
  );
end;
$$;

create policy "Upload claim evidence" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'claim-evidence' and public.claim_evidence_path_access(name, true));
create policy "Read claim evidence" on storage.objects
  for select to authenticated
  using (bucket_id = 'claim-evidence' and public.claim_evidence_path_access(name, false));

-- File a claim ---------------------------------------------------------------------

create function public.submit_warranty_claim(p_warranty uuid, p_description text, p_evidence text[] default '{}')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_w public.warranties%rowtype;
  v_description text := btrim(coalesce(p_description, ''));
  v_evidence text[] := coalesce(p_evidence, '{}');
  v_path text;
  v_id uuid;
begin
  if v_user is null then
    raise exception 'Silakan masuk terlebih dahulu.' using errcode = '42501';
  end if;

  select * into v_w from public.warranties where id = p_warranty for update;
  if not found then
    raise exception 'Garansi tidak ditemukan.' using errcode = 'P0001';
  end if;
  if v_w.customer_id <> v_user then
    raise exception 'Hanya pemilik garansi yang dapat mengajukan klaim.' using errcode = '42501';
  end if;
  if v_w.status = 'claimed' then
    raise exception 'Garansi ini sedang dalam proses klaim.' using errcode = 'P0001';
  end if;
  if v_w.status = 'void' then
    raise exception 'Garansi ini sudah tidak berlaku.' using errcode = 'P0001';
  end if;
  if not public.warranty_claimable(v_w.status, v_w.service_warranty_expires_at, v_w.part_warranty_expires_at) then
    raise exception 'Masa garansi sudah berakhir.' using errcode = 'P0001';
  end if;

  if char_length(v_description) < 20 then
    raise exception 'Jelaskan keluhanmu minimal 20 karakter.' using errcode = 'P0001';
  end if;
  if char_length(v_description) > 2000 then
    raise exception 'Keluhan maksimal 2000 karakter.' using errcode = 'P0001';
  end if;

  if cardinality(v_evidence) > 10 then
    raise exception 'Maksimal 10 berkas bukti.' using errcode = 'P0001';
  end if;
  if (select count(distinct e) from unnest(v_evidence) e) <> cardinality(v_evidence) then
    raise exception 'Berkas bukti tidak valid.' using errcode = 'P0001';
  end if;
  foreach v_path in array v_evidence loop
    if v_path !~ ('^' || p_warranty::text || '/[0-9a-f-]{36}\.(jpg|png|webp|mp4|mov)$') then
      raise exception 'Berkas bukti tidak valid.' using errcode = 'P0001';
    end if;
    if not exists (select 1 from storage.objects o where o.bucket_id = 'claim-evidence' and o.name = v_path) then
      raise exception 'Berkas bukti belum selesai diunggah.' using errcode = 'P0001';
    end if;
  end loop;

  insert into public.warranty_claims (warranty_id, claimant_id, complaint_description, evidence_urls)
  values (p_warranty, v_user, v_description, (select coalesce(array_agg(e order by e), '{}') from unnest(v_evidence) e))
  returning id into v_id;
  return v_id;
end;
$$;

-- Review a claim: the warranty's technician or an admin ----------------------------------

-- p_action: 'review' (take it up), 'approve_rework' (free repeat service) or 'reject' (a reason is required).
create function public.review_warranty_claim(
  p_claim uuid,
  p_action text,
  p_notes text default null,
  p_scheduled_at timestamptz default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_claim public.warranty_claims%rowtype;
  v_w public.warranties%rowtype;
  v_notes text := nullif(btrim(coalesce(p_notes, '')), '');
  v_model uuid;
  v_type public.service_type := 'drop_off';
  v_address text;
  v_technician uuid;
  v_booking uuid;
begin
  if v_user is null then
    raise exception 'Silakan masuk terlebih dahulu.' using errcode = '42501';
  end if;
  if p_action not in ('review', 'approve_rework', 'reject') then
    raise exception 'Tindakan tidak dikenal.' using errcode = 'P0001';
  end if;

  select * into v_claim from public.warranty_claims where id = p_claim for update;
  if not found then
    raise exception 'Klaim tidak ditemukan.' using errcode = 'P0001';
  end if;
  select * into v_w from public.warranties where id = v_claim.warranty_id for update;

  if not (public.is_staff() or v_w.technician_id = v_user) then
    raise exception 'Hanya teknisi penanggung jawab atau admin yang dapat menangani klaim.' using errcode = '42501';
  end if;
  if v_claim.status not in ('submitted', 'reviewing') then
    raise exception 'Klaim ini sudah diproses.' using errcode = 'P0001';
  end if;
  if v_notes is not null and char_length(v_notes) > 2000 then
    raise exception 'Catatan maksimal 2000 karakter.' using errcode = 'P0001';
  end if;

  if p_action = 'review' then
    if v_claim.status <> 'submitted' then
      raise exception 'Klaim ini sudah ditinjau.' using errcode = 'P0001';
    end if;
    update public.warranty_claims set status = 'reviewing', technician_notes = coalesce(v_notes, technician_notes)
    where id = p_claim;

  elsif p_action = 'reject' then
    if v_notes is null or char_length(v_notes) < 10 then
      raise exception 'Tulis alasan penolakan, minimal 10 karakter.' using errcode = 'P0001';
    end if;
    update public.warranty_claims set status = 'rejected', technician_notes = v_notes where id = p_claim;
    update public.warranties set status = 'active' where id = v_w.id and status = 'claimed';

  else
    if p_scheduled_at is not null and p_scheduled_at <= now() then
      raise exception 'Jadwal servis ulang harus di masa depan.' using errcode = 'P0001';
    end if;
    if v_w.booking_id is not null then
      select b.model_id, b.service_type, b.address into v_model, v_type, v_address
      from public.service_bookings b where b.id = v_w.booking_id;
    end if;
    -- Only a real technician can hold the ticket; otherwise it waits in the admin queue.
    select p.id into v_technician from public.profiles p where p.id = v_w.technician_id and p.role = 'technician';

    -- Free: no diagnosis means no quote, and a ticket without a quote is never paid into escrow.
    insert into public.service_bookings (user_id, model_id, technician_id, status, service_type, scheduled_at, address, notes)
    values (
      v_claim.claimant_id, v_model, v_technician, 'confirmed', v_type,
      coalesce(p_scheduled_at, now() + interval '1 day'), v_address,
      'Servis ulang garansi ' || v_w.warranty_code || E'\n' || left(btrim(v_claim.complaint_description), 700)
    )
    returning id into v_booking;

    update public.warranty_claims
    set status = 'approved_rework', rework_booking_id = v_booking, technician_notes = coalesce(v_notes, technician_notes)
    where id = p_claim;
  end if;
  return p_claim;
end;
$$;

-- Public verification --------------------------------------------------------------

-- Anyone with the link may verify a warranty, so this returns only what is safe to show a stranger: the customer as
-- initials ("B. S."), never a phone number, e-mail address or home address, and the claims as status and dates only
-- (the complaint text and photos stay private). The photos of the work are served by the app, not by this function.
drop function public.get_public_warranty(uuid);

create function public.get_public_warranty(p_warranty_id uuid)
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
    'laptop_model', w.device_info ->> 'laptop_model',
    'modules', coalesce(w.device_info -> 'modules', '[]'::jsonb),
    'parts', coalesce((
      select jsonb_agg(jsonb_build_object('name', p ->> 'name', 'quantity', p -> 'quantity', 'warranty_days', p -> 'warranty_days'))
      from jsonb_array_elements(coalesce(w.device_info -> 'parts', '[]'::jsonb)) p
    ), '[]'::jsonb),
    'issued_at', w.issued_at,
    'work_submitted_at', wp.submitted_at,
    'service_warranty_expires_at', w.service_warranty_expires_at,
    'part_warranty_expires_at', w.part_warranty_expires_at,
    'customer_initials', (
      select string_agg(upper(left(part, 1)) || '.', ' ')
      from unnest((string_to_array(btrim(coalesce(c.full_name, '')), ' '))[1:2]) part where part <> ''
    ),
    'technician_name', nullif(btrim(coalesce(t.full_name, '')), ''),
    'action_notes', wp.action_notes,
    'proof_hash', w.proof_hash,
    'blockchain_status', w.blockchain_status,
    'blockchain_network', w.blockchain_network,
    'tx_hash', w.tx_hash,
    'block_number', w.block_number,
    'block_timestamp', w.block_timestamp,
    'claims', coalesce((
      select jsonb_agg(jsonb_build_object('status', k.status, 'created_at', k.created_at, 'updated_at', k.updated_at) order by k.created_at desc)
      from public.warranty_claims k where k.warranty_id = w.id
    ), '[]'::jsonb)
  )
  from public.warranties w
  join public.profiles c on c.id = w.customer_id
  join public.work_proofs wp on wp.id = w.work_proof_id
  left join public.profiles t on t.id = w.technician_id
  where w.id = p_warranty_id;
$$;

-- The storage paths of the photos and videos behind a warranty. The paths alone open nothing (the bucket is private);
-- the app turns them into short-lived links with the service role, so that client never filters a table by a value
-- taken from the request.
create function public.get_public_warranty_media(p_warranty_id uuid)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select wp.media_urls
  from public.warranties w
  join public.work_proofs wp on wp.id = w.work_proof_id
  where w.id = p_warranty_id;
$$;

-- Function privileges ------------------------------------------------------------------

revoke execute on function public.submit_warranty_claim(uuid, text, text[]) from public, anon;
grant execute on function public.submit_warranty_claim(uuid, text, text[]) to authenticated;
revoke execute on function public.review_warranty_claim(uuid, text, text, timestamptz) from public, anon;
grant execute on function public.review_warranty_claim(uuid, text, text, timestamptz) to authenticated;
revoke execute on function public.claim_evidence_path_access(text, boolean) from public, anon;
grant execute on function public.claim_evidence_path_access(text, boolean) to authenticated;
revoke execute on function public.get_public_warranty(uuid) from public;
grant execute on function public.get_public_warranty(uuid) to anon, authenticated;
revoke execute on function public.get_public_warranty_media(uuid) from public;
grant execute on function public.get_public_warranty_media(uuid) to anon, authenticated;

-- Triggers and the claimable check are internal.
revoke execute on function public.on_warranty_claim_filed() from public, anon, authenticated;
revoke execute on function public.on_rework_booking_closed() from public, anon, authenticated;
revoke execute on function public.warranty_claimable(public.warranty_status, timestamptz, timestamptz) from public, anon;
