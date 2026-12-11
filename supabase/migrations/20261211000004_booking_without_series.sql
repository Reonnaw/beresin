-- Bookings no longer ask for a laptop series. The column stays for tickets that already have one.
alter table public.service_bookings alter column model_id drop not null;

update public.spare_parts
set description = regexp_replace(description, 'untuk seri (13|16)', 'untuk laptop \1 inci')
where description ~ 'untuk seri (13|16)';

-- Signed-in users can also write through the Supabase API directly, past the checks in the app.
-- The quote and the length limits therefore live here. "not valid" leaves existing rows alone.
create function public.quote_booking()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- The upper bound of every reported fault, so the final bill never exceeds what the customer saw.
  new.estimated_cost := (
    select sum(i.estimated_cost_max)
    from public.diagnostic_issues i
    where new.diagnosis @> jsonb_build_object('findings', jsonb_build_array(jsonb_build_object('issueId', i.id)))
  );
  return new;
end;
$$;

create trigger service_bookings_quote before insert on public.service_bookings
  for each row execute function public.quote_booking();

alter table public.service_bookings
  add constraint service_bookings_address_length check (char_length(address) <= 500) not valid,
  add constraint service_bookings_notes_length check (char_length(notes) <= 1000) not valid;

alter table public.orders
  add constraint orders_shipping_address_length check (char_length(shipping_address) <= 500) not valid;

alter table public.profiles
  add constraint profiles_full_name_length check (char_length(full_name) <= 100) not valid,
  add constraint profiles_phone_length check (char_length(phone) <= 20) not valid;
