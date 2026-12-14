import { NextResponse } from 'next/server';
import { getStripe } from '@/lib/stripe';
import { getSupabaseAdmin } from '@/lib/supabase';
import { sendClaimConfirmationEmail, sendClaimNotificationEmail } from '@/lib/mailer';

/**
 * POST /api/stripe/webhook
 * Stripe webhook endpoint. Verifies the signature with STRIPE_WEBHOOK_SECRET
 * (raw body — do not parse JSON before verifying), then records subscription
 * state in the `subscriptions` table.
 *
 * Handled events:
 *   - checkout.session.completed — links the Stripe customer + subscription
 *     to the clinic (from session metadata), trial ends 60 days out.
 *   - customer.subscription.created / updated / deleted — keeps the
 *     subscription row current (status, trial end, current period end).
 *   - invoice.payment_succeeded — records a successful payment.
 *
 * Until Stripe is configured this answers 503. No charges are processed
 * anywhere else in the codebase.
 */
export async function POST(req: Request) {
  const stripe = getStripe();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !webhookSecret) {
    return NextResponse.json(
      { ok: false, error: 'not_configured', message: 'Stripe is not connected yet.' },
      { status: 503 },
    );
  }

  const signature = req.headers.get('stripe-signature');
  if (!signature) {
    return NextResponse.json({ ok: false, error: 'missing_signature' }, { status: 400 });
  }

  let event;
  try {
    const rawBody = await req.text();
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err) {
    console.error('[stripe] webhook signature verification failed:', err);
    return NextResponse.json({ ok: false, error: 'invalid_signature' }, { status: 400 });
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    // Signature was valid; we just have nowhere to record it yet.
    console.warn('[stripe] webhook received but Supabase is not configured; event not recorded:', event.type);
    return NextResponse.json({ ok: true, recorded: false });
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as {
          id: string;
          customer: string;
          subscription: string | null;
          metadata?: { clinic_id?: string; claim_id?: string; rate?: string };
        };
        if (session.subscription && session.metadata?.clinic_id) {
          const { error } = await admin.from('subscriptions').upsert(
            {
              clinic_id: session.metadata.clinic_id,
              stripe_customer_id: session.customer,
              stripe_subscription_id: session.subscription,
              rate: session.metadata.rate ?? 'early',
              status: 'trialing',
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'stripe_subscription_id' },
          );
          if (error) throw error;
        }
        if (session.metadata?.claim_id) {
          // Paid claim: verification is next. Payment alone never flips
          // the Verified badge or creates a login.
          const { data: claim } = await admin
            .from('clinic_claims')
            .update({ status: 'pending_verification', updated_at: new Date().toISOString() })
            .eq('id', session.metadata.claim_id)
            .select('clinic_name, contact_name, contact_email, contact_phone, address_line')
            .maybeSingle();
          if (claim) {
            try {
              await sendClaimNotificationEmail({
                clinicName: claim.clinic_name,
                contactName: claim.contact_name,
                contactEmail: claim.contact_email,
                contactPhone: claim.contact_phone,
                isExistingListing: !claim.address_line,
              });
              await sendClaimConfirmationEmail({
                to: claim.contact_email,
                clinicName: claim.clinic_name,
              });
            } catch (err) {
              console.error('[stripe] claim emails failed:', err);
            }
          }
        }
        break;
      }
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        const sub = event.data.object as {
          id: string;
          customer: string;
          status: string;
          trial_end: number | null;
          // Pre-2025-03-31.basil accounts send this on the subscription;
          // newer accounts send it on each subscription item instead.
          current_period_end?: number;
          items?: { data?: Array<{ current_period_end?: number }> };
          metadata?: { clinic_id?: string; rate?: string };
        };
        if (sub.metadata?.clinic_id) {
          const periodEnd = sub.current_period_end ?? sub.items?.data?.[0]?.current_period_end;
          const { error } = await admin.from('subscriptions').upsert(
            {
              clinic_id: sub.metadata.clinic_id,
              stripe_customer_id: sub.customer,
              stripe_subscription_id: sub.id,
              rate: sub.metadata.rate ?? 'early',
              status: sub.status,
              trial_end: sub.trial_end ? new Date(sub.trial_end * 1000).toISOString() : null,
              current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'stripe_subscription_id' },
          );
          if (error) throw error;
        }
        break;
      }
      case 'invoice.payment_succeeded': {
        const invoice = event.data.object as {
          // Pre-basil: top-level. Basil and later: under parent.
          subscription?: string | null;
          parent?: { subscription_details?: { subscription?: string | null } };
        };
        const subscriptionId =
          invoice.subscription ?? invoice.parent?.subscription_details?.subscription;
        if (subscriptionId) {
          const { error } = await admin
            .from('subscriptions')
            .update({ updated_at: new Date().toISOString() })
            .eq('stripe_subscription_id', subscriptionId);
          if (error) throw error;
        }
        break;
      }
      default:
        break;
    }
  } catch (err) {
    console.error('[stripe] webhook handling failed:', err);
    return NextResponse.json({ ok: false, error: 'handler_error' }, { status: 500 });
  }

  return NextResponse.json({ ok: true, received: true });
}
