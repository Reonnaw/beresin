-- What customers think of beresin itself, shown on the homepage. One review per account.

create table public.site_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  -- Copied from the profile by a trigger: profiles are private, review names are public.
  author_name text not null default 'Pelanggan',
  rating smallint not null check (rating between 1 and 5),
  comment text not null check (char_length(btrim(comment)) between 1 and 500),
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function public.prepare_site_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.author_name := coalesce(
    (select nullif(btrim(p.full_name), '') from public.profiles p where p.id = new.user_id),
    'Pelanggan'
  );
  new.updated_at := now();
  return new;
end;
$$;

-- Not on is_hidden: moderation must not look like an edit by the author.
create trigger site_reviews_prepare before insert or update of rating, comment on public.site_reviews
  for each row execute function public.prepare_site_review();

alter table public.site_reviews enable row level security;

create policy "Visible reviews are public" on public.site_reviews
  for select to anon, authenticated using (not is_hidden);
create policy "Authors and admins read hidden reviews" on public.site_reviews
  for select to authenticated using (user_id = auth.uid() or public.is_staff());
create policy "Customers review the site" on public.site_reviews
  for insert to authenticated with check (user_id = auth.uid());
create policy "Authors edit own site review" on public.site_reviews
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select on public.site_reviews to anon, authenticated;
grant insert (user_id, rating, comment) on public.site_reviews to authenticated;
-- is_hidden is left out, so an author cannot bring back a review an admin hid.
grant update (rating, comment) on public.site_reviews to authenticated;

create function public.set_site_review_hidden(review uuid, hidden boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_staff() then
    raise exception 'Hanya admin yang bisa menyembunyikan ulasan.' using errcode = '42501';
  end if;
  update public.site_reviews set is_hidden = hidden where id = review;
end;
$$;

revoke execute on function public.set_site_review_hidden(uuid, boolean) from public, anon;
grant execute on function public.set_site_review_hidden(uuid, boolean) to authenticated;
