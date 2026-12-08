import { NextResponse } from 'next/server';
import { getStripe, getVerifiedPriceId, isStripeConfigured, VERIFIED_TRIAL_DAYS, type VerifiedRate } from '@/lib/stripe';

/**
 * POST /api/stripe/checkout
 * Body: { clinicId: string, rate?: 'early' | 'later' }
 *
 * Creates a Stripe Checkout Session for a Verified subscription:
 * mode 'subscription', 90-day free trial (the 3-month free Verified pilot),
 * then the flat monthly fee. No charge happens at checkout — the trial
 * means the first payment is 90 days out.
 *
 * Until Stripe is configured (keys + price IDs in env), this answers 503.
 * Clinic onboarding is manual for now; this route is the self-serve path
 * that opens once the Stripe account exists.
 */
export async function POST(req: Request) {
  if (!isStripeConfigured()) {
    return NextResponse.json(
      { ok: false, error: 'not_configured', message: 'Stripe is not connected yet.' },
      { status: 503 },
    );
  }

  let body: { clinicId?: unknown; rate?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid_body' }, { status: 400 });
  }

  const clinicId = typeof body.clinicId === 'string' ? body.clinicId : '';
  const rate: VerifiedRate = body.rate === 'later' ? 'later' : 'early';
  if (!clinicId) {
    return NextResponse.json({ ok: false, error: 'invalid_body' }, { status: 400 });
  }

  const priceId = getVerifiedPriceId(rate);
  const stripe = getStripe();
  if (!priceId || !stripe) {
    return NextResponse.json({ ok: false, error: 'not_configured' }, { status: 503 });
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      line_items: [{ price: priceId, quantity: 1 }],
      subscription_data: {
        trial_period_days: VERIFIED_TRIAL_DAYS,
        metadata: { clinic_id: clinicId, tier: 'verified', rate },
      },
      metadata: { clinic_id: clinicId, tier: 'verified', rate },
      success_url: `${siteUrl}/for-clinics?checkout=success&clinic=${encodeURIComponent(clinicId)}`,
      cancel_url: `${siteUrl}/for-clinics?checkout=cancelled`,
    });
    return NextResponse.json({ ok: true, url: session.url });
  } catch (err) {
    console.error('[stripe] checkout failed:', err);
    return NextResponse.json({ ok: false, error: 'stripe_error' }, { status: 500 });
  }
}
