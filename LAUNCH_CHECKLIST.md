# Launch checklist — Family Doctor Alerts

Target: launch at the start of January 2027. Updated Dec 16, 2026, after the
owner/invite login test, clinic expansion load and directory search changes. **Do not charge any clinic or
present the site as launched until every open item below is checked.**
Order agreed with Angad: backend first, domain connection last, so the idea
is not discoverable before launch.

## Built and verified (Dec 14, 2026)

- [x] Site live on Vercel at family-doctor-alerts.vercel.app (Hobby plan for
  now): directory with status-first ordering (Accepting, Waitlist, status
  not confirmed, Paused; distance breaks ties), clinic landing pages,
  for-clinics page, clinic portal, privacy page.
- [x] Distance search: clinics carry latitude/longitude at postal-code-area
  (FSA) centroid level; the patient's first 3 postal characters resolve
  against a bundled GeoNames dataset; straight-line distances labelled
  approximate; downtown Toronto default labelled as such.
- [x] 171 unverified GTA clinics loaded for testing from public sources, no
  status claimed, never in alerts or patient requests, claim/correct/remove
  path on each listing. The 8 sample clinics were deleted Dec 16, 2026.
- [x] Email alerts verified end to end: confirmation names the clinic, flip
  to Accepting sends exactly one alert, re-saving Accepting sends no
  duplicate. Temporary sender is Angad's existing Gmail via an app password
  he entered in Vercel himself; revoke it when Zoho takes over.
- [x] Patient requests verified end to end: request enrolment form (name,
  email, optional phone, postal area, language, household size, optional
  doctor gender preference; express consent; no health info, no free text),
  clinic portal inbox and monthly numbers, outcome emails on
  Invited/Waitlisted/Declined, monthly numbers email on the 1st.
- Pricing changed Dec 23, 2026 (Angad, voice): back to $99/mo early,
  $159/mo later, to get the first clinics in; raise later if needed.
  Site copy, terms-facing pages and both lawyer briefs updated Dec 23.
  Stripe test prices created fresh Dec 24 (early $99
  price_1UqEruP4N9Y46XytKTRsynDH, later $159
  price_1UqEuPP4N9Y46Xytzb2HBIop) and swapped into Vercel Production by
  Angad Dec 24. Pitch deck/script still show $159/$199, regenerate
  before pitching.
- Pricing principle (Angad, Dec 17, 2026): a clinic's rate is locked at
  signup and never raised for that clinic, ever. Trust is the biggest
  factor; future price rises apply to new clinics only.
- [x] Stripe test mode complete: Verified $159/mo early, $199/mo later,
  60-day free trial, card collected up front, webhook records the trialing
  subscription. Checkout success and cancelled banners, plus a dedicated
  claim completion page.
- [x] Claim flow verified end to end: claim your clinic, pay, pending
  verification (hidden from the directory, no badge or login yet), owner
  and clinic notification emails, Clinic Login separate for verified
  clinics. Payment alone never verifies a clinic.
- [x] Terms of service drafted and live at /terms (Dec 14, 2026, Angad
  approved): patient terms plus clinic terms covering the flat fee, trial
  conversion, verification before badge/login, status accuracy, patient
  request data use/deletion, listing removal and liability cap. The claim
  form tick-box links to the clinic terms and records the acceptance time.
  Draft only, not legal advice; lawyer review is a gate below.
- [x] Supabase connected (Canada Central); portal status toggle, requests,
  claims and subscriptions all writing to it.
- [x] Trial check-in live (Dec 15, 2026): deck and terms promise "We check
  in a week before your trial ends, before any charge," and the site
  emails each clinic then with first charge date/amount and
  cancellation/extension options.
- [x] One-tap unsubscribe hardened (Dec 15, 2026, Angad kept the one-tap
  promise): tap lands on "You have been unsubscribed" with Undo,
  scanner-safe (page submits after load, native unsubscribe headers),
  failure-honest retry state. Request/outcome emails carry no unsubscribe
  (transactional).
- [x] Pitch presentation rebuilt (Dec 15, 2026): $159/$199, 60-day trial
  with card and auto-billing disclosed, trial check-in line, status only,
  claim then pay then verify then login, real Pexels stock photos (no AI
  imagery; patient slide is a person on their phone at home).

## Gates still open

### 1. Lawyer review — Angad sends it himself
- [ ] Angad reviews and sends the **hypothetical** lawyer brief
  (`family-doctor-lawyer-brief-hypothetical.md`, updated Dec 14, 2026 to
  describe the service as built) to an Ontario health lawyer himself.
  Big Hero does **not** contact any lawyer.
- [ ] Questions Q1 to Q8: flat fee steering/fee-sharing, Featured deferred,
  alert CASL/PHIPA wording, unverified listings notice, patient contact
  details, CASL footer mailing address, claim-flow payment before
  verification with trial auto-billing, and the clinic terms contract
  (clickwrap acceptance, clauses Ontario health law requires or prohibits,
  PHIPA wording for patient request data, patient terms). The lawyer
  reviews the drafted /terms page and privacy page before launch.
- [ ] **Do not charge clinics or launch until the lawyer has reviewed it.**
  The build is not legal clearance. Holiday slowdown makes this the most
  time-critical item. Dec 16, 2026 Angad questioned whether the brief is
  really needed; Big Hero advised yes and suggested flat-fee quotes from
  two or three lawyers. His decision is pending.

### 2. Zoho mailbox — replaces the temporary Gmail sender
- [ ] Zoho Mail Lite mailbox on the domain ($12/yr per mailbox, flat
  regardless of clinic count): domain verification, MX/SPF/DKIM records at
  Porkbun, mailbox created, app-specific password.
- [ ] Point the site mailer at Zoho (SMTP host change), send test
  confirmation, alert and outcome emails, then revoke the personal-Gmail
  app password.
- [ ] Fill in privacy-page contact details and the CASL footer mailing
  address once the lawyer answers Q6 and Angad chooses the address.

### 3. Real clinic data — replace the samples and test rows
- [x] Two interested clinics confirmed Dec 16, 2026: both actively
  accepting new patients; one is only 2-3 months old (likely roster room,
  strong first Verified candidate).
- [ ] Create portal logins and set contact_email, phone and next_steps for
  every real Verified clinic; walk them through setting their status.
- [x] Sample/test cleanup Dec 16, 2026: ABC and Test Claim Clinic deleted
  with claims/subscriptions/portal links; 8 sample clinics deleted with
  test requests/alerts/subscription; PROTOTYPE removed from header;
  reject now emails the clinic. Test auth users may remain in Supabase
  Auth (harmless, no clinic link).
- [ ] Re-verify all 241 unverified rows against their source URLs before
  publishing (some were verified from directory text after a rate limit),
  and fix the 5 rows missing postal codes (3 original + 2 Oakville
  expansion rows) so every published clinic has coordinates.
- [x] Clinic expansion loaded Dec 16, 2026 at Angad's direction: 70 of 71
  (Mississauga 48, Oakville 28, Burlington 20, Milton 17; directory 241
  unverified; samples/test deleted later Dec 16). Pinnacle concierge removed Dec 16 at his call.
  Caveats remain: 2 Oakville rows missing postal codes, 3 postal
  conflicts to re-verify before publishing.
- [x] Owner/invite login setup done Dec 16, 2026: OWNER_SECRET set in
  Vercel, existing-email verify fix pushed, both test claims verified by
  Angad, ABC invite/set-password/login and status toggle worked. Portal
  address editing, phone under clinic details, next-steps textarea and
  clinic-name search added Dec 16. Still to confirm: forgot-password
  reset email end to end.
- [x] Directory browsing Dec 16, 2026: "Clinic name (optional)" search
  (ignores distance limit), 10 clinics per page with Previous/Next
  scrolling to the top of the list, home page starts with no listings
  until a postal code or clinic name is entered.
- [x] Homepage copy settled late Dec 16, 2026: headline "Find a family
  doctor near you" (Angad reversed the ", free" headline), sub-line
  "See which clinics are accepting new patients, or get an email when
  one near you opens up.", and "free" in the section heading "How
  requests work (free for patients)". Show copy samples before
  deploying headline changes.

### 4. Stripe live mode — launch-time only
- [ ] Activate the live account (legal name, date of birth, address, bank;
  sole proprietor, no dedicated business name yet).
- [ ] Copy product, $159/$199 prices and webhook to live mode, swap the
  keys in Vercel, set the public business name/descriptor, update the
  website URL to familydoctoralerts.ca.
- [ ] One live-mode smoke check that checkout and webhook still agree,
  without charging a real clinic before the lawyer clears it.

### 5. Pitch materials
- [ ] Fill in the pitch contact line (name, email, phone, website or
  booking link) in the pitch document and pitch script.
- [x] Presentation regenerated Dec 15, 2026 (see Built and verified).
- [ ] Pitch-script PDF still shows the old numbers; regenerate with
  $159/$199, the 60-day trial and the claim flow, on Angad's word.

### 6. Domain and hosting — last, at launch
- [x] familydoctoralerts.ca bought on Porkbun; connection deliberately
  held until launch.
- [ ] Add the domain in Vercel, set DNS at Porkbun, set
  NEXT_PUBLIC_SITE_URL to https://familydoctoralerts.ca, verify.
- [ ] Upgrade Vercel Hobby to Pro ($20/mo) before commercial launch.
- [ ] Optional later: gtafamilydoctor.ca redirect.

### 7. Final pre-launch checks
- [ ] Full patient flow on a phone, light and dark: search, alert signup,
  confirmation, request enrolment, outcome email, unsubscribe.
- [ ] Full clinic flow: claim, checkout, verification, login, status flip,
  alert sends, request inbox, monthly numbers.
- [ ] Confirm both crons are running: daily alert-queue backstop and the
  monthly numbers email on the 1st.

## After launch

- Marketing at launch only (plan agreed Dec 16, 2026): week 1 Facebook
  community groups + Nextdoor (admin permission first, no blasting, not
  Marketplace; launch post drafted, read back before reuse); Reddit city
  subs answering as questions appear; parent/newcomer groups; week 2
  settlement agencies + library/community flyers with QR; city landing
  pages for Google search as first post-launch build; local news pitch;
  verified clinics share with waitlists/walk-ins. Skip paid ads until
  revenue, TikTok/Instagram until there is a face, classifieds.
- Track signups per clinic, alerts sent, unsubscribes, request outcomes
  and clinic status freshness; a clinic that never updates its status
  goes stale.
- Parked until revenue or real traffic justifies them: anonymous feedback
  section (patient or clinic, plus suggestion; Angad, Dec 14, 2026, side
  burner so it does not collect fake suggestions now), clinic-pin map and
  exact geocoding, live clinic wait times, Featured tier, doctor-gender
  search filter (needs Verified clinics self-reporting which doctors are
  accepting), 6-month re-request cooldown after a decline.
