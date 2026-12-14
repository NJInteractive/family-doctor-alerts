import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getStripe, getVerifiedPriceId, isStripeConfigured, VERIFIED_TRIAL_DAYS } from '@/lib/stripe';

/**
 * POST /api/claims
 * Body: { clinicId?, clinicName?, addressLine?, city?, postalCode?,
 *         contactName, contactEmail, contactPhone, consent: true, website? }
 *
 * A clinic claims its listing (clinicId given) or registers a new one.
 * The claim is recorded, then the clinic goes straight to Stripe checkout:
 * 60-day free trial, card on file, flat monthly fee after. Payment does
 * NOT verify the clinic. The webhook marks the claim
 * pending_verification and emails both sides; the owner verifies the
 * clinic is real before the Verified badge and portal login switch on.
 * New clinics get a hidden pending clinics row so the subscription has
 * something to attach to.
 */
export async function POST(req: Request) {
  const admin = getSupabaseAdmin();
  if (!admin || !isStripeConfigured()) {
    return NextResponse.json(
      { ok: false, error: 'not_configured', message: 'Claims are not connected yet.' },
      { status: 503 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid_body' }, { status: 400 });
  }

  // Honeypot: silently accept so bots learn nothing, store nothing.
  if (typeof body.website === 'string' && body.website.trim() !== '') {
    return NextResponse.json({ ok: true });
  }

  const str = (v: unknown, max: number) =>
    typeof v === 'string' && v.trim().length <= max ? v.trim() : '';
  const clinicId = str(body.clinicId, 120);
  const clinicName = str(body.clinicName, 160);
  const addressLine = str(body.addressLine, 200);
  const city = str(body.city, 80);
  const postalCode = str(body.postalCode, 12).toUpperCase();
  const contactName = str(body.contactName, 120);
  const contactEmail = str(body.contactEmail, 200).toLowerCase();
  const contactPhone = str(body.contactPhone, 40);

  if (
    contactName.length < 2 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail) ||
    contactPhone.length < 7 ||
    body.consent !== true ||
    (!clinicId && (clinicName.length < 2 || !addressLine || !city))
  ) {
    return NextResponse.json({ ok: false, error: 'invalid_body' }, { status: 400 });
  }

  let resolvedClinicId = clinicId;
  let resolvedClinicName = clinicName;

  if (clinicId) {
    const { data: clinic, error } = await admin
      .from('clinics')
      .select('id, name, tier')
      .eq('id', clinicId)
      .maybeSingle();
    if (error || !clinic) {
      return NextResponse.json({ ok: false, error: 'clinic_not_found' }, { status: 404 });
    }
    if (clinic.tier === 'verified') {
      return NextResponse.json(
        { ok: false, error: 'already_verified', message: 'This clinic is already verified. Use the clinic login.' },
        { status: 409 },
      );
    }
    resolvedClinicName = clinic.name;
  } else {
    // New clinic: hidden pending row until verification.
    resolvedClinicId = `claim-${crypto.randomUUID().slice(0, 8)}`;
    const { error } = await admin.from('clinics').insert({
      id: resolvedClinicId,
      name: clinicName,
      area: city,
      address_line: addressLine,
      postal_code: postalCode,
      status: 'paused',
      tier: 'free',
      is_pending: true,
      contact_email: contactEmail,
      phone: contactPhone,
    });
    if (error) {
      console.error('[claims] pending clinic insert failed:', error.message);
      return NextResponse.json({ ok: false, error: 'db_error' }, { status: 500 });
    }
  }

  const { data: claim, error: claimError } = await admin
    .from('clinic_claims')
    .insert({
      clinic_id: resolvedClinicId,
      clinic_name: resolvedClinicName,
      address_line: addressLine || null,
      city: city || null,
      postal_code: postalCode || null,
      contact_name: contactName,
      contact_email: contactEmail,
      contact_phone: contactPhone,
    })
    .select('id')
    .single();
  if (claimError || !claim) {
    console.error('[claims] claim insert failed:', claimError?.message);
    return NextResponse.json({ ok: false, error: 'db_error' }, { status: 500 });
  }

  const stripe = getStripe();
  const priceId = getVerifiedPriceId('early');
  if (!stripe || !priceId) {
    return NextResponse.json({ ok: false, error: 'not_configured' }, { status: 503 });
  }
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://family-doctor-alerts.vercel.app';
  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer_email: contactEmail,
      line_items: [{ price: priceId, quantity: 1 }],
      subscription_data: {
        trial_period_days: VERIFIED_TRIAL_DAYS,
        metadata: { clinic_id: resolvedClinicId, claim_id: claim.id, tier: 'verified', rate: 'early' },
      },
      metadata: { clinic_id: resolvedClinicId, claim_id: claim.id, tier: 'verified', rate: 'early' },
      success_url: `${siteUrl}/for-clinics?checkout=success&clinic=${encodeURIComponent(resolvedClinicId)}`,
      cancel_url: `${siteUrl}/claim?cancelled=1${clinicId ? `&clinic=${encodeURIComponent(clinicId)}` : ''}`,
    });
    await admin
      .from('clinic_claims')
      .update({ stripe_checkout_session_id: session.id, updated_at: new Date().toISOString() })
      .eq('id', claim.id);
    return NextResponse.json({ ok: true, url: session.url });
  } catch (err) {
    console.error('[claims] checkout failed:', err);
    return NextResponse.json({ ok: false, error: 'stripe_error' }, { status: 500 });
  }
}
