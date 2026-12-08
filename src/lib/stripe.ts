// Stripe integration skeleton for Family Doctor Alerts.
//
// Verified subscriptions ONLY — one tier, flat monthly fee, never per patient:
//   - Early-adopter rate: $109/month (locked for early clinics)
//   - Regular rate:       $159/month (for clinics joining later)
//   - 3 months free Verified pilot: Stripe trial, 90 days, then billing starts.
// Featured does NOT exist (parked Dec 3, 2026 — it returns only if directory
// density ever justifies paying for top placement).
//
// NO Stripe account, product, or price exists yet. Nothing here creates one.
// Setup (see README "Stripe setup"):
//   1. Create the Stripe account.
//   2. Create a product "Verified" with two recurring monthly prices:
//      $109 and $159. Copy the price IDs into STRIPE_PRICE_VERIFIED_EARLY
//      and STRIPE_PRICE_VERIFIED_LATER.
//   3. Add the webhook endpoint /api/stripe/webhook in the Dashboard and
//      copy the signing secret into STRIPE_WEBHOOK_SECRET.
// Until the keys are set, checkout returns a clear "not configured" error
// and no charge can happen.

import Stripe from 'stripe';

export function isStripeConfigured(): boolean {
  return Boolean(
    process.env.STRIPE_SECRET_KEY &&
      process.env.STRIPE_PRICE_VERIFIED_EARLY &&
      process.env.STRIPE_PRICE_VERIFIED_LATER,
  );
}

let stripeClient: Stripe | null = null;

export function getStripe(): Stripe | null {
  if (!process.env.STRIPE_SECRET_KEY) return null;
  if (!stripeClient) {
    stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY, {
      apiVersion: '2025-02-24.acacia',
    });
  }
  return stripeClient;
}

export type VerifiedRate = 'early' | 'later';

/** Price ID for the requested Verified rate. Null when not configured. */
export function getVerifiedPriceId(rate: VerifiedRate): string | null {
  const id =
    rate === 'early'
      ? process.env.STRIPE_PRICE_VERIFIED_EARLY
      : process.env.STRIPE_PRICE_VERIFIED_LATER;
  return id && !id.startsWith('price_') ? null : (id ?? null);
}

/** The 3-month free Verified pilot, as a Stripe trial length in days. */
export const VERIFIED_TRIAL_DAYS = 90;

/** Flat monthly fee in cents, for display only — Stripe is the source of
 *  truth for the actual charge (the price IDs above). */
export const VERIFIED_PRICES = {
  early: { cadPerMonth: 109, label: '$109/month' },
  later: { cadPerMonth: 159, label: '$159/month' },
} as const;
