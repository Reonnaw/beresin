-- Demo homepage reviews. Run once in the SQL editor after 20261211000002_site_reviews.sql; re-running skips existing accounts.
-- The accounts have no password, so nobody can sign in as them.

do $$
declare
  r record;
  new_id uuid;
begin
  for r in
    select * from (values
      ('Ilham M.', 'ilham.demo@example.com', 5,
        'Ganti baterai sendiri modal part dari sini. Enak bisa lihat dulu letak baterainya di explode view sebelum buka baut, jadi nggak asal bongkar.',
        interval '21 days'),
      ('Salsa', 'salsa.demo@example.com', 4,
        'Booking servisnya gampang dan statusnya di Lacak Servis jelas. Cuma waktu pertama buka di HP, model 3D-nya agak lama munculnya.',
        interval '9 days'),
      ('Kevin Hartono', 'kevin.demo@example.com', 5,
        'Laptop sering mati sendiri kalau lagi panas. Saya centang overheat di workbench, estimasinya langsung keluar, dan biaya akhirnya masih masuk rentang yang ditampilkan.',
        interval '2 days')
    ) as t (full_name, email, rating, comment, age)
  loop
    continue when exists (select 1 from auth.users u where u.email = r.email);
    new_id := gen_random_uuid();

    -- handle_new_user creates the profile from full_name; the empty token columns keep Auth's user list working.
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', new_id, 'authenticated', 'authenticated', r.email, '', now() - r.age,
      '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', r.full_name), now() - r.age, now() - r.age,
      '', '', '', ''
    );

    insert into public.site_reviews (user_id, rating, comment, created_at)
    values (new_id, r.rating, r.comment, now() - r.age);
  end loop;
end;
$$;
