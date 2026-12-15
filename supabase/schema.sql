-- Family Doctor Alerts — Supabase schema
-- Run in the Supabase Dashboard SQL editor (one project, free tier is fine).
-- Run supabase/seed.sql afterwards to load the 8 sample clinics.
-- Row Level Security is ON for every table. Policies below let the public
-- anon key read listings and insert alert signups, and let the service-role
-- key (server only) do everything else. Clinic admins authenticate with
-- Supabase Auth; the API verifies ownership server-side (see
-- src/app/api/portal/status/route.ts) — RLS alone is not the access check.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------- clinics
create table if not exists public.clinics (
  id text primary key,
  name text not null,
  area text not null,
  address_line text not null default '',
  postal_code text not null default '',
  latitude double precision,
  longitude double precision,
  -- Legacy sample distance; real distances are computed from latitude /
  -- longitude against the patient's postal-code area. Kept so older rows
  -- and seeds do not break; not read by the site.
  distance_km numeric not null default 0,
  status text not null default 'unknown'
    check (status in ('accepting', 'waitlist', 'paused', 'unknown')),
  tier text not null default 'free'
    check (tier in ('verified', 'free')),
  languages text[] not null default '{}',
  note text not null default '',
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.clinics enable row level security;

drop policy if exists "public read clinics" on public.clinics;
create policy "public read clinics"
  on public.clinics for select using (true);

-- ---------------------------------------------------------- clinic_admins
-- Links a Supabase Auth user to the clinic(s) they manage. Accounts are
-- created by the site owner (Dashboard > Authentication > Add user), then a
-- row is inserted here. No self-service clinic signup at launch.
create table if not exists public.clinic_admins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  clinic_id text not null references public.clinics (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, clinic_id)
);

alter table public.clinic_admins enable row level security;

drop policy if exists "admins read own links" on public.clinic_admins;
create policy "admins read own links"
  on public.clinic_admins for select using (auth.uid() = user_id);

-- ----------------------------------------------------- alert_subscriptions
-- One row per (email, clinic). clinic_id null = "any clinic in my area".
-- consent_given_at is the CASL express-consent record. Unsubscribe is a
-- random token; is_active=false means unsubscribed. We hold NO health
-- information and NO OHIP numbers — email + clinic + consent only.
create table if not exists public.alert_subscriptions (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  clinic_id text references public.clinics (id) on delete set null,
  postal_code text,
  consent_given_at timestamptz not null default now(),
  unsubscribe_token text not null unique default encode(gen_random_bytes(24), 'hex'),
  is_active boolean not null default true,
  unsubscribed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (email, clinic_id)
);

alter table public.alert_subscriptions enable row level security;

drop policy if exists "public insert subscriptions" on public.alert_subscriptions;
create policy "public insert subscriptions"
  on public.alert_subscriptions for insert with check (true);

-- ------------------------------------------------------------ alert_queue
-- One row per alert email to send. Status: pending | sent | failed | skipped.
-- Rows are created when a clinic flips to Accepting (see
-- src/lib/alerts.ts) and sent by scripts/process-alert-queue.ts or
-- POST /api/alerts/process-queue — only once the mailer is configured.
create table if not exists public.alert_queue (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.alert_subscriptions (id) on delete cascade,
  clinic_id text not null references public.clinics (id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'sent', 'failed', 'skipped')),
  error text,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.alert_queue enable row level security;

-- ----------------------------------------------------------- subscriptions
-- Stripe Verified subscriptions, one row per Stripe subscription. The
-- webhook (src/app/api/stripe/webhook/route.ts) is the only writer.
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  clinic_id text not null references public.clinics (id) on delete cascade,
  stripe_customer_id text,
  stripe_subscription_id text unique,
  rate text not null default 'early' check (rate in ('early', 'later')),
  status text not null default 'trialing',
  trial_end timestamptz,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.subscriptions enable row level security;

drop policy if exists "admins read own subscription" on public.subscriptions;
create policy "admins read own subscription"
  on public.subscriptions for select using (
    exists (
      select 1 from public.clinic_admins
      where clinic_admins.user_id = auth.uid()
        and clinic_admins.clinic_id = subscriptions.clinic_id
    )
  );

-- ------------------------------------------------------- base privileges
-- RLS policies alone do NOT let a role touch a table: Postgres checks the
-- table-level privilege first, and only then applies the policy. Without
-- these grants every anon/authenticated query fails with 42501 "permission
-- denied" and the site silently falls back (listings) or reports "not
-- linked" (portal) even when the data and policies are correct. Each grant
-- below matches exactly what its policy promises; the service-role key
-- (server only) bypasses RLS and is unaffected.
grant select on public.clinics to anon, authenticated;
grant select on public.clinic_admins to authenticated;
grant insert on public.alert_subscriptions to anon, authenticated;
grant select on public.subscriptions to authenticated;
-- alert_queue has no policy and is server-only (service-role key): no grant.
-- The service-role key (server only) bypasses RLS but still needs base
-- table privileges, like any other role. Without these, server-side work
-- (portal status check, alert signup, queue processing, Stripe webhook)
-- fails with 42501 "permission denied" even though the key is valid.
grant select, insert, update, delete on public.clinic_admins to service_role;
grant select, insert, update, delete on public.clinics to service_role;
grant select, insert, update, delete on public.alert_subscriptions to service_role;
grant select, insert, update, delete on public.alert_queue to service_role;
grant select, insert, update, delete on public.subscriptions to service_role;

-- ------------------------------------------------------- patient_requests
-- A patient asking a Verified clinic to consider them ("Request to join").
-- This is the attribution record: every row provably came through the site,
-- and the portal counts are what a clinic sees at renewal time. Contact
-- details only (name, email, optional phone) with express consent to share
-- them with the chosen clinic. NO health information, NO OHIP numbers, no
-- free-text message field by design. Server-only table: the public form
-- posts to /api/requests (service-role key); clinic admins read and update
-- through /api/portal/requests, which verifies ownership server-side.
alter table public.clinics add column if not exists contact_email text;

create table if not exists public.patient_requests (
  id uuid primary key default gen_random_uuid(),
  clinic_id text not null references public.clinics (id) on delete cascade,
  patient_name text not null,
  patient_email text not null,
  patient_phone text,
  status text not null default 'new'
    check (status in ('new', 'invited', 'waitlisted', 'declined')),
  consent_given_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (clinic_id, patient_email)
);

alter table public.patient_requests enable row level security;
-- No anon/authenticated policy or grant: server-only, like alert_queue.
grant select, insert, update, delete on public.patient_requests to service_role;

-- Clinic contact details shown to invited patients. phone and next_steps
-- are set by the clinic in the portal ("call us at ... to book a
-- meet-and-greet") and included in the outcome email we send when the
-- clinic invites, waitlists or declines a patient request.
alter table public.clinics add column if not exists phone text;
alter table public.clinics add column if not exists next_steps text;

-- Structured context on a patient request, so a clinic has a real basis
-- for invite / waitlist / decline without any health information:
-- postal code area (first 3 characters only), preferred language, and
-- household size. No free-text field, by design.
alter table public.patient_requests add column if not exists postal_area text;
alter table public.patient_requests add column if not exists preferred_language text;
alter table public.patient_requests add column if not exists household_size text;

-- ------------------------------------------------------------ clinic_claims
-- Claim flow: a clinic claims its listing (or registers a new one), pays
-- through Stripe checkout (60-day free trial, card on file), and only then
-- is verified by the owner before the Verified badge and portal login are
-- switched on. Payment alone never verifies a clinic: anyone could
-- otherwise claim a clinic they do not own and intercept its requests.
-- New clinics get a hidden pending clinics row (is_pending) so the
-- subscription has something to attach to; it stays out of the directory
-- until verification.
alter table public.clinics add column if not exists is_pending boolean not null default false;

create table if not exists public.clinic_claims (
  id uuid primary key default gen_random_uuid(),
  clinic_id text references public.clinics (id) on delete set null,
  clinic_name text not null,
  address_line text,
  city text,
  postal_code text,
  contact_name text not null,
  contact_email text not null,
  contact_phone text not null,
  status text not null default 'pending_payment'
    check (status in ('pending_payment', 'pending_verification', 'verified', 'rejected')),
  stripe_checkout_session_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.clinic_claims enable row level security;
-- No public policies: service role only, like patient_requests.
grant select, insert, update, delete on public.clinic_claims to service_role;

-- Optional doctor gender preference on a patient request. A preference the
-- clinic can consider when assigning, never a filter: listings are
-- clinics, not individual doctors, and we hold no doctor-level data.
alter table public.patient_requests add column if not exists doctor_preference text;

-- Clickwrap record: when the claimant accepted the clinic terms.
alter table public.clinic_claims add column if not exists terms_accepted_at timestamptz;

-- Trial check-in email sent once, about a week before trial_end.
alter table public.subscriptions add column if not exists trial_reminder_sent_at timestamptz;
