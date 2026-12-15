-- Demo purchase history: past, delivered spare-part orders and the reviews their buyers wrote.
-- Run once in the SQL editor after seed.sql and the part_reviews migration; seed_site_reviews.sql is optional.
-- A buyer who already has any order is skipped, so re-running adds nothing. Accounts have no password, so
-- nobody can sign in as them. Stock is left as it is: the catalog counts are the stock after these sales.

do $$
declare
  b record;
  p record;
  buyer_id uuid;
  part public.spare_parts%rowtype;
  new_order uuid;
begin
  for b in
    select * from (values
      ('Ilham M.', 'ilham.demo@example.com', 'Jl. Kaliurang Km 5 No. 12, Sleman, DI Yogyakarta'),
      ('Salsa', 'salsa.demo@example.com', 'Jl. Dago Asri II No. 8, Coblong, Bandung'),
      ('Kevin Hartono', 'kevin.demo@example.com', 'Jl. Pluit Karang Indah Blok B No. 21, Jakarta Utara'),
      ('Dimas Pratama', 'dimas.demo@example.com', 'Perum Griya Asri Blok C2 No. 4, Sidoarjo'),
      ('Rani Wulandari', 'rani.demo@example.com', 'Jl. Gajah Mada No. 77, Semarang'),
      ('Putri A.', 'putri.demo@example.com', 'Jl. Sudirman No. 3, Pekanbaru'),
      ('Bagus Setiawan', 'bagus.demo@example.com', 'Jl. Raya Ubud No. 40, Gianyar, Bali')
    ) as t (full_name, email, address)
  loop
    select id into buyer_id from auth.users where email = b.email;

    if buyer_id is null then
      buyer_id := gen_random_uuid();
      -- handle_new_user creates the profile from full_name; the empty token columns keep Auth's user list working.
      insert into auth.users (
        instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
        confirmation_token, recovery_token, email_change_token_new, email_change
      ) values (
        '00000000-0000-0000-0000-000000000000', buyer_id, 'authenticated', 'authenticated', b.email, '', now() - interval '90 days',
        '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', b.full_name),
        now() - interval '90 days', now() - interval '90 days',
        '', '', '', ''
      );
    end if;

    continue when exists (select 1 from public.orders o where o.user_id = buyer_id);

    -- One order per purchase. rating null = bought but did not review, as most buyers do.
    for p in
      select * from (values
        ('ilham.demo@example.com', 'BRS-BAT-13-61', 1, interval '34 days', 5,
          'Baterai lama sudah drop ke 40%. Pasang ini sekitar 10 menit, sekarang tahan 8 jam buat kuliah. Packing rapi, ada bubble wrap tebal.'),
        ('ilham.demo@example.com', 'BRS-EXP-USBC', 2, interval '12 days', 4,
          'Pas dan langsung kebaca. Kurang satu: tidak ada catatan mana port yang mendukung charging.'),
        ('salsa.demo@example.com', 'BRS-SSD-1T-G4', 1, interval '45 days', 5,
          'Upgrade dari 256GB. Booting jadi kurang dari 10 detik. Panduan di workbench membantu, saya baru pertama kali buka laptop.'),
        ('salsa.demo@example.com', 'BRS-RAM-16-D5', 1, interval '45 days', 5, null),
        ('kevin.demo@example.com', 'BRS-FAN-13-HS', 1, interval '20 days', 5,
          'Laptop dulu mati sendiri kalau render. Setelah ganti heatsink ini suhu turun jauh dan sudah tidak mati lagi.'),
        ('kevin.demo@example.com', 'BRS-SSD-512-G4', 1, interval '70 days', 5,
          'Sudah dua bulan dipakai harian, suhunya aman dan belum pernah hilang dari BIOS.'),
        ('dimas.demo@example.com', 'BRS-SCR-13-2K', 1, interval '58 days', 5,
          'Layar saya retak karena jatuh. Panel ini warnanya bagus dan matte-nya enak, tidak silau di kafe. Bezel magnetiknya praktis.'),
        ('dimas.demo@example.com', 'BRS-EXP-HDMI', 1, interval '6 days', 4,
          'Lancar ke monitor 4K. Agak hangat kalau dipakai lama, tapi masih wajar.'),
        ('rani.demo@example.com', 'BRS-KBD-13-ID', 1, interval '27 days', 4,
          'Kena tumpahan kopi, ganti input deck ini dan semua tombol normal lagi. Backlight-nya rata. Minus: layout US, saya kira ada versi lain.'),
        ('rani.demo@example.com', 'BRS-BAT-13-61', 1, interval '11 days', 5,
          'Baterai lama menggembung sampai touchpad susah diklik. Yang ini pas, tidak ada celah di casing, dan pengisian penuh kurang dari 2 jam.'),
        ('putri.demo@example.com', 'BRS-RAM-32-D5', 1, interval '40 days', 5,
          'Buat edit video, 32GB terasa banget bedanya. Dual channel langsung aktif tanpa setting apa pun.'),
        ('putri.demo@example.com', 'BRS-SSD-512-G4', 1, interval '15 days', 4,
          'Kencang dan dingin. Saya pakai sebagai drive kedua untuk proyek.'),
        ('bagus.demo@example.com', 'BRS-BAT-16-85', 1, interval '52 days', 5,
          'Laptop 16 inci saya sekarang kuat seharian kerja remote. Kapasitas terbaca 85Wh di BIOS, sesuai deskripsi.'),
        ('bagus.demo@example.com', 'BRS-FAN-16-DUAL', 1, interval '9 days', 3,
          'Pendinginnya bekerja, tapi suaranya lebih berisik dari kipas bawaan saat beban penuh.'),
        ('bagus.demo@example.com', 'BRS-EXP-USBC', 3, interval '9 days', null, null)
      ) as t (email, sku, quantity, age, rating, comment)
      where t.email = b.email
    loop
      select * into part from public.spare_parts where sku = p.sku;
      continue when part.id is null;

      -- Inserted already delivered, so the status triggers (stock, escrow and proof guards) never run.
      insert into public.orders (user_id, status, total_amount, shipping_address, paid_at, created_at, updated_at)
      values (buyer_id, 'delivered', part.price * p.quantity, b.address,
        now() - p.age + interval '12 minutes', now() - p.age, now() - p.age + interval '3 days')
      returning id into new_order;

      insert into public.order_items (order_id, spare_part_id, quantity, unit_price)
      values (new_order, part.id, p.quantity, part.price);

      if p.rating is not null then
        -- prepare_part_review copies the buyer's name from the profile.
        insert into public.part_reviews (spare_part_id, user_id, rating, comment, created_at)
        values (part.id, buyer_id, p.rating, p.comment, now() - p.age + interval '5 days')
        on conflict (spare_part_id, user_id) do nothing;
      end if;
    end loop;
  end loop;
end;
$$;
