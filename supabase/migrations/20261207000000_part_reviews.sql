-- Buyer ratings and reviews for spare parts. One review per buyer per part;
-- only someone with a non-cancelled order containing the part may write one.

create table public.part_reviews (
  id uuid primary key default gen_random_uuid(),
  spare_part_id uuid not null references public.spare_parts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- Copied from the profile by a trigger: profiles are private, review names are public.
  author_name text not null default 'Pembeli',
  rating smallint not null check (rating between 1 and 5),
  comment text check (char_length(comment) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (spare_part_id, user_id)
);

create index on public.part_reviews (spare_part_id);

create function public.has_purchased(part uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.orders o
    join public.order_items i on i.order_id = o.id
    where o.user_id = auth.uid() and o.status <> 'cancelled' and i.spare_part_id = part
  );
$$;

revoke execute on function public.has_purchased(uuid) from public, anon;
grant execute on function public.has_purchased(uuid) to authenticated;

create function public.prepare_part_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select coalesce(nullif(btrim(p.full_name), ''), 'Pembeli') into new.author_name
  from public.profiles p where p.id = new.user_id;
  new.author_name := coalesce(new.author_name, 'Pembeli');
  new.updated_at := now();
  return new;
end;
$$;

create trigger part_reviews_prepare before insert or update on public.part_reviews
  for each row execute function public.prepare_part_review();

alter table public.part_reviews enable row level security;

create policy "Reviews are public" on public.part_reviews
  for select to anon, authenticated using (true);
create policy "Buyers review parts they ordered" on public.part_reviews
  for insert to authenticated
  with check (user_id = auth.uid() and public.has_purchased(spare_part_id));
create policy "Authors edit own review" on public.part_reviews
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Authors delete own review" on public.part_reviews
  for delete to authenticated using (user_id = auth.uid());

grant select on public.part_reviews to anon, authenticated;
grant insert (spare_part_id, user_id, rating, comment), delete on public.part_reviews to authenticated;
-- Authors may change only what they wrote; the part, owner and name stay fixed.
grant update (rating, comment) on public.part_reviews to authenticated;
