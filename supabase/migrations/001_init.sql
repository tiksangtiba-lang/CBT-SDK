-- ============================================================================
-- CBT SUMATIF SD — Supabase PostgreSQL Migration 001 (Full Relational Schema)
-- ============================================================================
create extension if not exists "pgcrypto";

-- 1. schools
create table if not exists public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  tagline text default 'Sistem Penilaian Digital Sekolah Dasar',
  npsn text unique,
  address text,
  city text,
  principal_name text,
  logo_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. school_settings
create table if not exists public.school_settings (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  active_academic_year text not null default '2026/2027',
  active_semester text not null check (active_semester in ('Ganjil','Genap')) default 'Ganjil',
  maintenance_mode boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (school_id)
);

-- 3. academic_years
create table if not exists public.academic_years (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  label text not null,
  semester text not null check (semester in ('Ganjil','Genap')),
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  unique (school_id, label, semester)
);

-- 4. profiles (linked to auth.users for Admin & Guru)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  school_id uuid references public.schools(id) on delete set null,
  email text not null unique,
  full_name text not null,
  role text not null check (role in ('admin','guru','siswa')) default 'guru',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. teachers
create table if not exists public.teachers (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  profile_id uuid references public.profiles(id) on delete set null,
  nip text,
  full_name text not null,
  email text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. classes (1A - 6B)
create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  name text not null,
  grade_level int not null check (grade_level between 1 and 6),
  homeroom_teacher_id uuid references public.teachers(id) on delete set null,
  academic_year text not null,
  capacity int not null default 32,
  created_at timestamptz not null default now(),
  unique (school_id, name, academic_year)
);

-- 7. subjects
create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  code text not null,
  name text not null,
  description text,
  created_at timestamptz not null default now(),
  unique (school_id, code)
);

-- 8. students (password stored strictly hashed with bcrypt/scrypt/argon2)
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete restrict,
  nis text not null,
  nisn text,
  full_name text not null,
  absen int not null check (absen >= 1),
  gender text check (gender in ('L','P')),
  academic_year text not null,
  password_hash text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, nis)
);
create index if not exists idx_students_class on public.students(class_id);
create index if not exists idx_students_nis on public.students(nis);

-- 9. question_banks
create table if not exists public.question_banks (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete restrict,
  owner_id uuid references public.profiles(id) on delete set null,
  name text not null,
  grade_level int not null check (grade_level between 1 and 6),
  semester text not null check (semester in ('Ganjil','Genap')),
  academic_year text not null,
  created_at timestamptz not null default now()
);

-- 10. questions
create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  bank_id uuid references public.question_banks(id) on delete set null,
  subject_id uuid not null references public.subjects(id) on delete restrict,
  created_by uuid references public.profiles(id) on delete set null,
  class_level int not null check (class_level between 1 and 6),
  semester text not null check (semester in ('Ganjil','Genap')),
  academic_year text not null,
  chapter text,
  type text not null check (type in ('pg','pg_kompleks','benar_salah','menjodohkan','isian','uraian')),
  prompt text not null,
  image_url text,
  answer_key jsonb not null default '{}'::jsonb,
  explanation text,
  weight numeric(6,2) not null default 10,
  difficulty text not null check (difficulty in ('Mudah','Sedang','Sulit')) default 'Sedang',
  status text not null check (status in ('draft','published')) default 'draft',
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_questions_subject_level on public.questions(subject_id, class_level);

-- 11. question_options
create table if not exists public.question_options (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  option_key text not null,
  option_text text not null,
  sort_order int not null default 0,
  unique (question_id, option_key)
);

-- 12. exams
create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete restrict,
  created_by uuid references public.profiles(id) on delete set null,
  title text not null,
  assessment_type text not null check (assessment_type in ('Sumatif Harian','Sumatif Tengah Semester','Sumatif Akhir Semester','Sumatif Akhir Tahun','Penilaian Lainnya')),
  semester text not null check (semester in ('Ganjil','Genap')),
  academic_year text not null,
  exam_date date,
  start_time time,
  end_time time,
  duration_minutes int not null check (duration_minutes >= 5),
  kkm int not null default 75 check (kkm between 0 and 100),
  token_code text,
  token_required boolean not null default true,
  instructions text,
  status text not null check (status in ('draft','terjadwal','aktif','selesai')) default 'draft',
  shuffle_questions boolean not null default false,
  shuffle_options boolean not null default false,
  show_score_immediately boolean not null default false,
  show_explanation boolean not null default false,
  max_attempts int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_exams_status_date on public.exams(status, exam_date);

-- 13. exam_questions (snapshot versioning agar soal tidak berubah saat bank soal diedit!)
create table if not exists public.exam_questions (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  source_question_id uuid references public.questions(id) on delete set null,
  order_index int not null default 0,
  snapshot_data jsonb not null,
  snapshot_answer_key jsonb not null,
  weight numeric(6,2) not null default 10
);
create index if not exists idx_exam_questions_exam on public.exam_questions(exam_id, order_index);

-- 14. exam_participants (class allowlist per exam)
create table if not exists public.exam_participants (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  unique (exam_id, class_id)
);

-- 15. exam_attempts (server-anchored timer!)
create table if not exists public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  status text not null check (status in ('berlangsung','selesai','waktu_habis','direset')) default 'berlangsung',
  started_at timestamptz not null default now(),
  ends_at timestamptz not null,
  submitted_at timestamptz,
  extra_minutes int not null default 0,
  question_order uuid[],
  last_activity_at timestamptz not null default now(),
  unique (exam_id, student_id)
);
create index if not exists idx_attempts_exam_status on public.exam_attempts(exam_id, status);

-- 16. student_answers (idempotent upsert per attempt + question)
create table if not exists public.student_answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.exam_attempts(id) on delete cascade,
  exam_question_id uuid not null references public.exam_questions(id) on delete cascade,
  answer_value jsonb not null default '""'::jsonb,
  is_doubtful boolean not null default false,
  manual_score numeric(6,2),
  manual_feedback text,
  graded_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (attempt_id, exam_question_id)
);
create index if not exists idx_answers_attempt on public.student_answers(attempt_id);

-- 17. exam_results
create table if not exists public.exam_results (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  attempt_id uuid not null unique references public.exam_attempts(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  correct_count int not null default 0,
  wrong_count int not null default 0,
  unanswered_count int not null default 0,
  raw_score numeric(8,2) not null default 0,
  max_score numeric(8,2) not null default 100,
  final_score numeric(5,2) not null default 0,
  is_passed boolean not null default false,
  is_final boolean not null default false,
  published boolean not null default false,
  essay_pending boolean not null default false,
  graded_at timestamptz not null default now()
);
create index if not exists idx_results_exam on public.exam_results(exam_id);
create index if not exists idx_results_student on public.exam_results(student_id);

-- 18. audit_logs (append-only)
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  actor_name text not null,
  actor_role text not null,
  action text not null,
  target text not null,
  details text,
  created_at timestamptz not null default now()
);
create index if not exists idx_audit_logs_created on public.audit_logs(created_at desc);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.schools enable row level security;
alter table public.school_settings enable row level security;
alter table public.academic_years enable row level security;
alter table public.profiles enable row level security;
alter table public.teachers enable row level security;
alter table public.classes enable row level security;
alter table public.subjects enable row level security;
alter table public.students enable row level security;
alter table public.question_banks enable row level security;
alter table public.questions enable row level security;
alter table public.question_options enable row level security;
alter table public.exams enable row level security;
alter table public.exam_questions enable row level security;
alter table public.exam_participants enable row level security;
alter table public.exam_attempts enable row level security;
alter table public.student_answers enable row level security;
alter table public.exam_results enable row level security;
alter table public.audit_logs enable row level security;

create or replace function public.is_admin()
returns boolean language sql stable security definer as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and is_active = true
  );
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin','guru') and is_active = true
  );
$$;

-- Staff policies (Admin/Guru)
create policy "schools_read_public" on public.schools for select using (true);
create policy "schools_admin_all" on public.schools for all using (public.is_admin());
create policy "settings_admin_all" on public.school_settings for all using (public.is_admin());
create policy "profiles_self_read" on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy "profiles_admin_all" on public.profiles for all using (public.is_admin());
create policy "teachers_staff_read" on public.teachers for select using (public.is_staff());
create policy "teachers_admin_write" on public.teachers for all using (public.is_admin());
create policy "classes_staff_read" on public.classes for select using (public.is_staff());
create policy "classes_admin_write" on public.classes for all using (public.is_admin());
create policy "subjects_staff_read" on public.subjects for select using (public.is_staff());
create policy "subjects_admin_write" on public.subjects for all using (public.is_admin());
create policy "students_staff_read" on public.students for select using (public.is_staff());
create policy "students_admin_write" on public.students for all using (public.is_admin());
create policy "questions_staff_all" on public.questions for all using (public.is_staff());
create policy "question_options_staff_all" on public.question_options for all using (public.is_staff());
create policy "exams_staff_all" on public.exams for all using (public.is_staff());
create policy "exam_questions_staff_all" on public.exam_questions for all using (public.is_staff());
create policy "exam_participants_staff_all" on public.exam_participants for all using (public.is_staff());
create policy "exam_attempts_staff_all" on public.exam_attempts for all using (public.is_staff());
create policy "student_answers_staff_all" on public.student_answers for all using (public.is_staff());
create policy "exam_results_staff_all" on public.exam_results for all using (public.is_staff());
create policy "audit_logs_admin_read" on public.audit_logs for select using (public.is_admin());
create policy "audit_logs_staff_insert" on public.audit_logs for insert with check (public.is_staff());
-- Note: Siswa mengakses ujian melalui Vercel Serverless Functions (/api/*) menggunakan
-- SUPABASE_SERVICE_ROLE_KEY di sisi server agar kunci jawaban TIDAK PERNAH terkirim ke browser siswa.
