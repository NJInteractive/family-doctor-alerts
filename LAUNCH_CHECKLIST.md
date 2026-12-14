# Launch checklist — Family Doctor Alerts

Target: launch at the start of January 2027. The codebase is built; these
are the gates still open. **Do not charge any clinic or present the site as
launched until every item is checked.**

## 1. Domain — buy it
- [ ] Buy **familydoctoralerts.ca** (first choice; re-checked available via
  CIRA RDAP on Dec 8, 2026 — re-check again at purchase time, domains move).
- [ ] Optional: also buy **gtafamilydoctor.ca** (~$15/year) and redirect it
  to the main site — it is the obvious local-search name.
- [ ] Buy from **Cloudflare Registrar or Porkbun** (~$12–15/year, no upsell
  games). Do **not** buy hosting from GoDaddy or build on Shopify for this
  site (wrong tool / poor value — see the Nov 10 notes).
- [ ] Point the domain at Vercel (add it in the Vercel project → Domains,
  follow the DNS prompts) and set `NEXT_PUBLIC_SITE_URL` to
  `https://familydoctoralerts.ca`.

## 2. Dedicated Gmail account — create it
- [ ] Create the new Gmail account for Family Doctor Alerts only.
- [ ] Turn on 2-Step Verification; create an App Password.
- [ ] Fill in `GMAIL_SMTP_USER`, `GMAIL_SMTP_APP_PASSWORD`, `MAIL_FROM` in
  Vercel env vars. Send a test alert to your own address before launch.
- [ ] Keep this account's credentials out of chat, code, and the repo.

## 3. Supabase project — create it
- [ ] Create the project; run `supabase/schema.sql`, then `supabase/seed.sql`.
- [ ] Add the three Supabase env vars to Vercel.
- [ ] Confirm the site reads listings from the database (not the seed
  fallback) before launch.

## 4. Stripe account — create it
- [x] Create the account; create product “Verified Clinic Listing” with
  $159/mo (early) and $199/mo (regular) prices; price IDs in env vars
  (sandbox, Dec 14, 2026).
- [x] Webhook destination `/api/stripe/webhook` created (5 events,
  snapshot payloads) and `STRIPE_WEBHOOK_SECRET` set; secret key set
  Dec 14, 2026. Live-mode copies of product, prices, webhook and keys
  still needed at launch.
- [x] 60-day trial confirmed in test checkout Dec 14, 2026 ($0 due today,
  $159/mo from day 61; webhook recorded the trialing subscription).
- [ ] Set `contact_email` for every Verified clinic (patient-request notifications and the monthly numbers email go there).

## 5. Lawyer review — Angad sends it himself
- [ ] Angad sends the **hypothetical** lawyer brief
  (`family-doctor-lawyer-brief-hypothetical.md`) to an Ontario health
  lawyer himself. Big Hero does **not** contact any lawyer.
- [ ] The brief covers: flat $159/$199 fee under O. Reg. 114/94 s.7 and
  O. Reg. 856/93; Verified ranking (Featured is parked — the question is
  deferred to a future phase); CASL/PHIPA wording.
- [ ] **Do not charge clinics or launch until the lawyer has reviewed it.**
  The build is not legal clearance.

## 6. Pitch contact line — fill it in
- [ ] The clinic pitch and pitch script still have a blank contact line
  (name, email, phone, website/booking link). Fill it in — clinics need a
  human to reply to.

## 7. Real clinic data — replace the samples
- [ ] Confirm what the two interested walk-in clinics actually are: do they
  **roster patients** (Verified listing) or are they **walk-in-only**?
  Walk-ins do not roster — they are listed separately on the real site.
- [ ] Add each real clinic to the `clinics` table with its real details
  (name, area, address, languages, status). Do not invent details.
- [ ] Create each clinic's portal login (Supabase Auth user + `clinic_admins`
  row) and walk them through setting their status.
- [ ] Delete the 8 sample clinics (`delete from public.clinics where
  is_sample = true;`) before launch, and remove the “sample” labelling
  where it no longer applies.

## 8. Pre-launch checks
- [x] Real distance lookup (done Dec 14, 2026): clinics carry
  latitude/longitude; the patient's postal-code area (first 3 characters
  only) resolves server-side against a bundled FSA-centroid dataset
  (`/api/geocode`, GeoNames CC BY 4.0, no third-party call); distances are
  straight-line and labelled approximate;
  until a postal code resolves they are measured from downtown Toronto and
  the page says so. Every real clinic row MUST have coordinates, or it only
  appears under "Any distance". (Nominatim was tried first and does not
  resolve Canadian FSA codes; the bundled dataset replaced it.)
- [ ] Test the full patient flow end-to-end: search → alert signup →
  confirmation email → unsubscribe link works.
- [ ] Test the full clinic flow: portal login → status flip to Accepting →
  queued alerts send → subscriber receives the email.
- [ ] Test a Stripe checkout in test mode (trial, no charge) and confirm the
  webhook records the subscription.
- [ ] Check the site on a phone (light + dark mode) — the audience is
  mostly on mobile.
- [ ] Privacy policy contact details filled in (currently marked “to be
  added once the launch mailbox is set up”).
- [ ] Confirm the queue schedule is running (Vercel Cron every 15 minutes
  with `ALERT_QUEUE_SECRET`, or `npm run process-queue` on a server).

## After launch
- Onboard clinics manually at first; self-serve checkout opens once Stripe
  is proven. Track: signups per clinic, alerts sent, unsubscribes, and
  clinic status freshness (a clinic that never updates its status goes
  stale — the pilot asks clinics to confirm weekly).
- Feedback section (Angad, Dec 14, 2026, add later): anonymous, two
  fields only — patient or clinic, and their suggestion. Store in a
  feedback table and email the owner; honeypot for spam. No reply
  possible by design.
