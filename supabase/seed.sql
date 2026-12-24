-- ============================================================================
-- CBT SUMATIF SD — Seed Data Demo (Hanya untuk lingkungan pengembangan / uji coba)
-- JANGAN jalankan di produksi tanpa mengganti password default!
-- ============================================================================
insert into public.schools (id, name, npsn, address, city, principal_name)
values (
  '00000000-0000-0000-0000-000000000001',
  'SDN Nusantara 01',
  '20104512',
  'Jl. Pendidikan No. 12, Kecamatan Harapan',
  'Bandung',
  'Drs. Hendra Wijaya, M.Pd.'
) on conflict (npsn) do nothing;

insert into public.school_settings (school_id, active_academic_year, active_semester)
values ('00000000-0000-0000-0000-000000000001', '2026/2027', 'Ganjil')
on conflict (school_id) do nothing;

insert into public.classes (school_id, name, grade_level, academic_year)
values
  ('00000000-0000-0000-0000-000000000001', '1A', 1, '2026/2027'),
  ('00000000-0000-0000-0000-000000000001', '2A', 2, '2026/2027'),
  ('00000000-0000-0000-0000-000000000001', '3A', 3, '2026/2027'),
  ('00000000-0000-0000-0000-000000000001', '4A', 4, '2026/2027'),
  ('00000000-0000-0000-0000-000000000001', '5A', 5, '2026/2027'),
  ('00000000-0000-0000-0000-000000000001', '6A', 6, '2026/2027')
on conflict do nothing;

insert into public.subjects (school_id, code, name, description)
values
  ('00000000-0000-0000-0000-000000000001', 'MTK', 'Matematika', 'Bilangan, pecahan, geometri, dan pengukuran'),
  ('00000000-0000-0000-0000-000000000001', 'BIN', 'Bahasa Indonesia', 'Membaca, memahami teks, dan menulis'),
  ('00000000-0000-0000-0000-000000000001', 'IPAS', 'IPAS', 'Ilmu Pengetahuan Alam dan Sosial'),
  ('00000000-0000-0000-0000-000000000001', 'PPKN', 'PPKn', 'Pancasila dan kewarganegaraan'),
  ('00000000-0000-0000-0000-000000000001', 'BIG', 'Bahasa Inggris', 'Kosakata dan percakapan dasar'),
  ('00000000-0000-0000-0000-000000000001', 'PAI', 'PAI', 'Pendidikan Agama dan Budi Pekerti')
on conflict do nothing;
