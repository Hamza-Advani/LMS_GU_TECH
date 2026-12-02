-- GU Tech LMS migration 002: sample/active account flags, result publishing, scheduled announcements,
-- 'excused' attendance, exam schedule, academic calendar, admin activity log.
-- ADDITIVE and idempotent. Requires 001. NOT yet applied to the live project (no access); inspect the live schema first.

-- ---------- profiles: sample flag, active flag, phone ----------
alter table public.profiles
  add column if not exists is_sample boolean not null default false,
  add column if not exists is_active boolean not null default true,
  add column if not exists phone text;
create index if not exists profiles_is_sample_idx on public.profiles (is_sample) where is_sample;

-- Deactivated accounts lose role-based privileges everywhere RLS uses current_role()/is_admin().
create or replace function public.current_role() returns text language sql stable security definer set search_path=public as $$
  select role from public.profiles where id = auth.uid() and is_active
$$;

-- Non-admins can never change identity, role, sample or active flags on their own row.
create or replace function public.protect_profile_columns() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if not public.is_admin() and auth.uid() is not null and auth.role() = 'authenticated' then
    new.role := old.role; new.roll_number := old.roll_number; new.email := old.email;
    new.program := old.program; new.semester := old.semester;
    new.is_sample := old.is_sample; new.is_active := old.is_active;
  end if;
  return new;
end $$;

-- ---------- attendance: 'excused' replaces 'leave' ----------
alter table public.attendance drop constraint if exists attendance_status_check;
update public.attendance set status = 'excused' where status = 'leave';
alter table public.attendance add constraint attendance_status_check check (status in ('present','absent','late','excused'));

-- ---------- marks: publishing + one row per student/course/assessment ----------
alter table public.marks add column if not exists published boolean not null default true;  -- existing rows stay visible
alter table public.marks alter column published set default false;                           -- new rows start unpublished
create unique index if not exists marks_unique_assessment on public.marks (course_id, student_id, assessment) where assessment is not null;
drop policy if exists marks_read on public.marks;
create policy marks_read on public.marks for select to authenticated
  using ((student_id = auth.uid() and published) or public.can_teach_course(course_id));

-- ---------- announcements: scheduled publishing ----------
alter table public.announcements add column if not exists publish_at timestamptz not null default now();
drop policy if exists announcements_read on public.announcements;
create policy announcements_read on public.announcements for select to authenticated
  using (
    (is_global or (course_id is not null and public.is_course_member(course_id)))
    and (publish_at <= now() or public.is_admin() or created_by = auth.uid())
  );

-- ---------- exams ----------
create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null,
  exam_type text not null default 'midterm' check (exam_type in ('quiz','midterm','final','practical','other')),
  exam_date date not null,
  start_time time not null,
  end_time time not null,
  room text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check (end_time > start_time)
);
create index if not exists exams_course_date_idx on public.exams (course_id, exam_date);

-- ---------- academic calendar ----------
create table if not exists public.academic_events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  event_date date not null,
  end_date date,
  category text not null default 'event' check (category in ('exam','holiday','deadline','event','semester')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check (end_date is null or end_date >= event_date)
);
create index if not exists academic_events_date_idx on public.academic_events (event_date);

-- ---------- admin activity log (written only by the API with the service role) ----------
create table if not exists public.activity_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_name text,
  action text not null,
  entity text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists activity_log_created_idx on public.activity_log (created_at desc);

alter table public.exams enable row level security;
alter table public.academic_events enable row level security;
alter table public.activity_log enable row level security;

drop policy if exists exams_read on public.exams;
create policy exams_read on public.exams for select to authenticated using (public.is_course_member(course_id));
drop policy if exists exams_admin_write on public.exams;
create policy exams_admin_write on public.exams for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists events_read on public.academic_events;
create policy events_read on public.academic_events for select to authenticated using (true);
drop policy if exists events_admin_write on public.academic_events;
create policy events_admin_write on public.academic_events for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists activity_admin_read on public.activity_log;
create policy activity_admin_read on public.activity_log for select to authenticated using (public.is_admin());
-- no insert/update/delete policies: only the service role (API) writes the log.
