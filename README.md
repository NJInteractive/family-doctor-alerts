# Family Doctor Alerts — production website

Patient-facing directory and alert service for family doctors accepting
patients in Ontario. A patient searches by postal code and language, sees
which clinics near them are accepting, waitlisted or paused, and gets **one
email** when a clinic in their area starts accepting. Clinics control their
own status and decide who to roster — the site never auto-accepts anyone,
holds no OHIP numbers, and holds no health information.

Design: the approved Jane-style prototype — teal/mint, Source Serif 4
headings, Nunito Sans body, soft mint rounded-rectangle hero,
“Find a family doctor near you”. Verified-only model, status-only listings
(no numeric spots count anywhere patient-facing).

> **NOT launch-ready.** This is a working codebase with the launch gates
> still open. See [LAUNCH_CHECKLIST.md](LAUNCH_CHECKLIST.md) — domain,
> dedicated Gmail account, Stripe account, lawyer review, and real clinic
> data are all still missing. Nothing here buys, creates, or charges anything.

## Stack

- **Next.js 15** (App Router, TypeScript) + plain CSS with design tokens
  (no Tailwind — the prototype's tokens are in `src/app/globals.css`)
- **Supabase** — Postgres tables + Auth for the clinic portal
- **Stripe** — Checkout + webhooks for Verified subscriptions
- **Nodemailer via Gmail SMTP** — alert + confirmation emails from the
  dedicated Family Doctor Alerts Gmail account
- Deploy target: **Vercel**

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in what you have; the site runs without it
npm run dev                  # http://localhost:3000
```

Without any environment variables the site still renders: clinic listings
fall back to the 8 labelled sample clinics, and the alert signup, clinic
portal, and Stripe checkout honestly report that they are not connected yet
instead of pretending to work.

```bash
npm run build    # production build check
npm start        # serve the production build
npm run typecheck
```

## Environment variables

Copy `.env.example` to `.env.local`. Every variable is documented there.

| Variable | What it is | Required for |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Public URL of the site (localhost by default; `https://familydoctoralerts.ca` in production) | Email links (unsubscribe, confirmation) |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase project URL + anon key | Real listings, alert signups, portal login |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role key (server only, never in the browser) | API routes (subscriptions, queue, status changes) |
| `GMAIL_SMTP_USER`, `GMAIL_SMTP_APP_PASSWORD`, `MAIL_FROM` | Dedicated Gmail account + app password + sender address | Sending any email |
| `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe API keys | Checkout |
| `STRIPE_PRICE_VERIFIED_EARLY`, `STRIPE_PRICE_VERIFIED_LATER` | Price IDs for $99/mo early and $159/mo later Verified | Checkout |
| `STRIPE_WEBHOOK_SECRET` | Webhook signing secret (`whsec_…`) | Webhook verification |
| `ALERT_QUEUE_SECRET` | Shared secret protecting `POST /api/alerts/process-queue` | Queue processing via cron |

## Pages

| Route | What it is |
|---|---|
| `/` | Home / search — hero, postal-code + language search, clinic list (accepting first), alert signup band |
| `/how-it-works` | Patient explanation, clinic-decides model, what we never hold |
| `/for-clinics` | Pricing: Listed free, Verified $99/mo early / $159/mo later, 2 months free pilot |
| `/portal` | Clinic login (Supabase Auth) + Accepting / Waitlist / Paused status control |
| `/privacy` | Privacy policy — no OHIP, no health info, CASL consent + unsubscribe |
| `/alerts/confirmed` | Alert signup confirmation landing page |

## API routes

| Route | What it does |
|---|---|
| `POST /api/alerts/subscribe` | Stores a subscription (express consent required) + sends the confirmation email when the mailer is configured. 503 when Supabase is not configured. |
| `GET /api/alerts/unsubscribe?token=…` | One-tap unsubscribe, no login |
| `POST /api/alerts/process-queue` | Sends pending queued alerts (max 50/call). Protected by `ALERT_QUEUE_SECRET` when set. Leaves rows pending when the mailer is not configured. |
| `POST /api/portal/status` | Verifies the clinic login server-side, updates the clinic status, and queues alert emails when flipping to Accepting |
| `POST /api/requests` | Patient "request to join" a Verified clinic (contact details only, express consent, no health info). Emails the clinic and the patient. One request per clinic + email. |
| `GET /api/portal/requests` | Clinic request inbox + current-month numbers (requests, alert subscribers, alerts sent). Clinic login verified server-side. |
| `POST /api/portal/requests/status` | Clinic marks a request invited / waitlisted / declined. |
| `GET /api/reports/monthly` | Monthly numbers email to every Verified clinic (previous month). Vercel Cron on the 1st; protected by `CRON_SECRET`. |
| `POST /api/stripe/checkout` | Creates a Checkout Session: Verified subscription, 60-day free trial, then $99 or $159/mo |
| `POST /api/stripe/webhook` | Verifies the Stripe signature and records subscription state |

Queue processing can also run from the command line: `npm run process-queue`
(see `scripts/process-alert-queue.ts`). Schedule it every 15 minutes in
production (Vercel Cron calling the API route is the simplest option).

## Database (Supabase)

1. Create a project at https://supabase.com/dashboard (free tier is fine).
2. In the SQL editor, run `supabase/schema.sql`, then `supabase/seed.sql`
   (loads the 8 sample clinics).
3. Copy the project URL + anon key + service-role key into `.env.local`.

Tables: `clinics`, `clinic_admins` (Auth user → clinic), `alert_subscriptions`
(email + clinic + consent + unsubscribe token), `alert_queue` (pending/sent/
failed), `subscriptions` (Stripe state, written by the webhook).

## Email setup (dedicated Gmail account)

1. Create the new Gmail account for Family Doctor Alerts only (Angad is
   creating it). **Do not use a personal Gmail.**
2. Turn on 2-Step Verification in that account.
3. Create an App Password: Google Account → Security → App passwords.
4. Set `GMAIL_SMTP_USER` (the address), `GMAIL_SMTP_APP_PASSWORD` (the
   16-character app password), and `MAIL_FROM` (the sender address).
5. Until these are set, no email is sent anywhere: confirmations are
   skipped and queued alerts stay `pending`.

## Stripe setup

1. Create the Stripe account at https://dashboard.stripe.com.
2. Create a product **“Verified”** with two recurring monthly prices:
   **$99** (early-adopter) and **$159** (regular). Copy the price IDs into
   `STRIPE_PRICE_VERIFIED_EARLY` / `STRIPE_PRICE_VERIFIED_LATER`.
3. Add the webhook endpoint `https://<your-domain>/api/stripe/webhook`,
   subscribe it to `checkout.session.completed`,
   `customer.subscription.created/updated/deleted`, and
   `invoice.payment_succeeded`. Copy the signing secret into
   `STRIPE_WEBHOOK_SECRET`.
4. Checkout creates a subscription with a **60-day trial** (the 2-month free
   Verified pilot) — no charge happens at signup.

## Adding the first real clinics

Do **not** edit the sample array in `src/lib/clinics.ts` to add a real
clinic. Instead (see LAUNCH_CHECKLIST.md for the full steps):

1. Insert a row in the `clinics` table (Dashboard → Table Editor, or SQL).
   Set `is_sample = false`, `tier = 'verified'` once the clinic is on the
   pilot, and the correct `status`.
2. Create the clinic's login in Supabase Auth (Dashboard → Authentication
   → Add user), then insert a row in `clinic_admins` linking that user to
   the clinic id.
3. When every sample row is replaced, delete the samples:
   `delete from public.clinics where is_sample = true;`
4. The two interested walk-in clinics: their details are **not yet known** —
   do not invent them. First confirm whether each one rosters patients
   (Verified listing) or is walk-in-only (the site lists walk-ins
   separately; they do not roster). Add them only with their real details.

## Deploy to Vercel

1. Push this folder to a Git repository (private to start).
2. In Vercel, import the repo. Framework preset: Next.js. No build
   overrides needed (`npm run build`).
3. Add the environment variables from `.env.local` in the Vercel project
   settings (all of them, including `NEXT_PUBLIC_SITE_URL`).
4. Deploy. Point the domain at Vercel once it is bought (see
   LAUNCH_CHECKLIST.md — domain first choice is `familydoctoralerts.ca`,
   re-checked available Dec 8, 2026; buy from Cloudflare Registrar or
   Porkbun, ~$12–15/year; Shopify and GoDaddy hosting are not recommended).
5. Set up the queue schedule: Vercel Cron calling
   `POST /api/alerts/process-queue` every 15 minutes with
   `ALERT_QUEUE_SECRET`, or run `npm run process-queue` from a server.

## What is stubbed vs working

**Working now (no accounts needed):** all pages render; search/filter/sort
over listings; light/dark theme toggle (light by default); alert signup
form validation + consent gating; clinic cards and badges.

**Working once Supabase is configured:** real listings from the database;
alert signups stored + queued; clinic portal login + status control;
status flips queue alert emails.

**Working (verified Dec 14, 2026):** confirmation emails naming the clinic;
alert emails sent immediately when a clinic flips to Accepting, no
duplicates on re-save; unsubscribe links. Sender is temporarily Angad's
Gmail via app password; Zoho mailbox on the domain replaces it pre-launch.

**Working once Stripe is configured:** Verified checkout (60-day trial,
then $99/$159 per location); webhook records subscription state.

**Deliberately not built:** self-serve clinic signup (onboarding is manual
for now); SMS alerts (email only at launch). Distance search is real:
clinic coordinates in the database, patient postal-code area geocoded via
`/api/geocode` against a bundled FSA-centroid dataset (GeoNames, CC BY
4.0; no third-party call, postal code never leaves our server),
straight-line kilometres
labelled approximate.
