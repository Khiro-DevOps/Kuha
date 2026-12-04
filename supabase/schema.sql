-- ============================================================================
-- Registrar Express — Phase 2 Supabase Single SQL Setup Script
-- ============================================================================
-- Run this entire file once in the Supabase SQL Editor.
-- Includes:
--   1. Core tables: users, tickets, walkin_queue, audit_logs
--   2. Row Level Security (RLS) policies for Hackathon MVP access
--   3. Supabase Realtime publication for live cross-device sync
--   4. Seed data for USERS ONLY (Student, Kiosk, Registrar) — no tickets/codes
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. USERS TABLE
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  role text not null check (role in ('student', 'kiosk', 'registrar')),
  email text unique not null,
  password text not null,
  name text not null,
  student_id text default '',
  program text default '',
  title text default '',
  terminal_location text default '',
  badge_label text default '',
  created_at timestamptz not null default now(),
  constraint users_student_email_domain_chk
    check (role <> 'student' or lower(email) like '%@uspf.edu.ph')
);

-- 2. TICKETS TABLE (Empty by default — created live by Student Portal)
create table if not exists public.tickets (
  id text primary key,
  student_id text not null,
  student_name text not null,
  program text not null default '',
  document_type text not null,
  quantity integer not null default 1 check (quantity >= 1 and quantity <= 5),
  unit_price numeric(10, 2) not null,
  total_amount numeric(10, 2) not null,
  payment_method text not null,
  claimant_type text not null check (claimant_type in ('SELF', 'REPRESENTATIVE')),
  representative_name text not null default '',
  authorization_consent boolean not null default false,
  pin text not null,
  status text not null check (status in ('ACTIVE', 'CLAIMED', 'CLAIMED_BY_REP', 'LOCKED', 'EXPIRED')),
  failed_attempts integer not null default 0,
  sha256_hash text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  claimed_at timestamptz
);

-- 3. WALK-IN QUEUE TABLE (Empty by default — created live by Kiosk Station 2)
create table if not exists public.walkin_queue (
  id text primary key,
  queue_number text unique not null,
  status text not null check (status in ('WAITING', 'SERVING', 'COMPLETED')),
  created_at timestamptz not null default now(),
  served_at timestamptz
);

-- 4. AUDIT LOGS TABLE (Empty by default — created live by system events)
create table if not exists public.audit_logs (
  id text primary key,
  event_type text not null,
  actor text not null,
  ticket_id text,
  details text not null,
  node_id text not null,
  created_at timestamptz not null default now()
);

-- Indexes for fast Kiosk & Registrar queries
create index if not exists idx_tickets_status on public.tickets (status);
create index if not exists idx_tickets_created_at on public.tickets (created_at desc);
create index if not exists idx_walkin_status on public.walkin_queue (status, created_at asc);
create index if not exists idx_audit_created_at on public.audit_logs (created_at desc);

-- ============================================================================
-- ROW LEVEL SECURITY (MVP Policies)
-- ============================================================================
alter table public.users enable row level security;
alter table public.tickets enable row level security;
alter table public.walkin_queue enable row level security;
alter table public.audit_logs enable row level security;

drop policy if exists "Allow anon read users" on public.users;
create policy "Allow anon read users"
  on public.users for select
  using (true);

drop policy if exists "Allow anon full access tickets" on public.tickets;
create policy "Allow anon full access tickets"
  on public.tickets for all
  using (true)
  with check (true);

drop policy if exists "Allow anon full access walkin_queue" on public.walkin_queue;
create policy "Allow anon full access walkin_queue"
  on public.walkin_queue for all
  using (true)
  with check (true);

drop policy if exists "Allow anon full access audit_logs" on public.audit_logs;
create policy "Allow anon full access audit_logs"
  on public.audit_logs for all
  using (true)
  with check (true);

-- ============================================================================
-- SUPABASE REALTIME PUBLICATION
-- ============================================================================
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'tickets'
  ) then
    alter publication supabase_realtime add table public.tickets;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'walkin_queue'
  ) then
    alter publication supabase_realtime add table public.walkin_queue;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'audit_logs'
  ) then
    alter publication supabase_realtime add table public.audit_logs;
  end if;
end $$;

-- ============================================================================
-- SEED DATA: USERS ONLY (No QR codes, tickets, walk-in numbers, or logs)
-- ============================================================================
insert into public.users (
  role,
  email,
  password,
  name,
  student_id,
  program,
  title,
  terminal_location,
  badge_label
)
values
  (
    'student',
    'juan.delacruz@uspf.edu.ph',
    'student123',
    'Juan Dela Cruz',
    '2022-04189',
    'BS Computer Science — 4th Year',
    '',
    '',
    'Student Portal (PWA)'
  ),
  (
    'student',
    'maria.santos@uspf.edu.ph',
    'student123',
    'Maria Santos',
    '2023-01942',
    'BS Information Technology — 3rd Year',
    '',
    '',
    'Student Portal (PWA)'
  ),
  (
    'student',
    'carlo.reyes@uspf.edu.ph',
    'student123',
    'Carlo Reyes',
    '2024-03815',
    'BS Accountancy — 2nd Year',
    '',
    '',
    'Student Portal (PWA)'
  ),
  (
    'student',
    'anne.villanueva@uspf.edu.ph',
    'student123',
    'Anne Villanueva',
    '2022-05204',
    'BS Nursing — 4th Year',
    '',
    '',
    'Student Portal (PWA)'
  ),
  (
    'student',
    'student.demo@uspf.edu.ph',
    'student123',
    'USPF Demo Student',
    '2025-00101',
    'BS Civil Engineering — 1st Year',
    '',
    '',
    'Student Portal (PWA)'
  ),
  (
    'kiosk',
    'kiosk-01@uspf.edu.ph',
    'kiosk123',
    'Express Kiosk #01',
    '',
    '',
    '',
    'Registrar Main Lobby — Station 1 & 2',
    'Registrar Kiosk Terminal'
  ),
  (
    'kiosk',
    'kiosk-02@uspf.edu.ph',
    'kiosk123',
    'Express Kiosk #02',
    '',
    '',
    '',
    'Registrar Annex Wing — Station 1 & 2',
    'Registrar Kiosk Terminal'
  ),
  (
    'registrar',
    'registrar@uspf.edu.ph',
    'registrar123',
    'Ms. Elena Santos',
    '',
    '',
    'University Registrar Officer',
    '',
    'Registrar Operations'
  ),
  (
    'registrar',
    'registrar.counter2@uspf.edu.ph',
    'registrar123',
    'Mr. Paolo Mendoza',
    '',
    '',
    'Station 2 Counter Officer',
    '',
    'Registrar Operations'
  ),
  (
    'registrar',
    'registrar.admin@uspf.edu.ph',
    'registrar123',
    'Dr. Clarissa Lim',
    '',
    '',
    'Head University Registrar',
    '',
    'Registrar Operations'
  )
on conflict (email) do nothing;
