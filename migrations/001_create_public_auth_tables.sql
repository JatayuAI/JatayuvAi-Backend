-- Migration: create public auth tables for custom auth (option B)

create extension if not exists "pgcrypto";

-- Users table (in public schema)
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  email text unique,
  phone text unique,
  name text,
  metadata jsonb default '{}'::jsonb,
  is_email_verified boolean default false,
  is_phone_verified boolean default false,
  is_profile_complete boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_users_email_lower on public.users ((lower(email)));
create index if not exists idx_users_phone on public.users (phone);

-- Refresh tokens (store only a hash of the token)
create table if not exists public.refresh_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete cascade,
  token_hash text not null,
  created_at timestamptz default now(),
  expires_at timestamptz not null,
  revoked boolean default false,
  replaced_by uuid
);
create index if not exists idx_refresh_tokens_user on public.refresh_tokens(user_id);

-- Sessions (optional)
create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete cascade,
  device_info text,
  ip inet,
  last_seen_at timestamptz default now(),
  created_at timestamptz default now(),
  revoked boolean default false
);
create index if not exists idx_sessions_user on public.sessions(user_id);

-- OTP audit (do NOT store plaintext OTPs here)
create table if not exists public.otp_audit (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete set null,
  contact_type text not null check (contact_type in ('phone','email')),
  contact_value text not null,
  otp_hash text,
  method text,
  sent_at timestamptz default now(),
  expires_at timestamptz,
  ip inet,
  user_agent text
);
create index if not exists idx_otp_audit_contact on public.otp_audit(contact_type, contact_value);

-- Verify attempts log
create table if not exists public.verify_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete set null,
  contact_type text not null check (contact_type in ('phone','email')),
  contact_value text not null,
  success boolean,
  attempted_at timestamptz default now(),
  ip inet,
  user_agent text
);
create index if not exists idx_verify_attempts_contact on public.verify_attempts(contact_type, contact_value);


-- user info
create table if not exists public.user_info (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz default now(),
  gender text,
  date_of_birth date,
  nationality text,
  martial_status text,
  anniversary date,
  city_of_residency text,
  state text,
  user_id uuid references public.users(id) on delete cascade,
  currency text,
  language text,
  updated_at timestamptz default now()
);
create index if not exists idx_basic_user_info on public.user_info(user_id);

create table if not exists public.user_documents (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz default now(),
  passport_number varchar,
  expiry_date date,
  aadhar_number varchar,
  pan_card_number varchar,
  issuing_country text,
  user_id uuid references public.users(id) on delete cascade,
  updated_at timestamptz default now()
);
create index if not exists idx_basic_user_documents on public.user_documents(user_id);

