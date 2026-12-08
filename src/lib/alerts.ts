// Alert subscriptions + queue for Family Doctor Alerts.
//
// Model (CASL-compliant):
//   - A patient signs up with an email + a clinic (or an area) and must tick
//     an express-consent checkbox. No consent, no signup.
//   - Each subscription carries a random unsubscribe token. The unsubscribe
//     link works in one tap, no login, and marks the subscription inactive.
//   - When a clinic flips its status to Accepting, one queued alert email is
//     created per active subscriber for that clinic. Queue rows are only
//     SENT when the mailer is configured (dedicated Gmail account); until
//     then they sit as `pending` — nothing is sent, nothing is lost.
//   - We hold NO health information and NO OHIP numbers. A subscription is
//     only an email, a clinic reference, and consent metadata.
//
// All writes require Supabase. Without it the API routes return 503 with a
// clear message instead of silently dropping signups.

import { randomBytes } from 'crypto';
import { getSupabaseAdmin } from './supabase';

export interface AlertSubscriptionInput {
  email: string;
  clinicId: string | null; // null = alert me for any clinic in my area
  postalCode: string | null;
  consent: boolean; // express consent to receive alert emails (CASL)
}

export type SubscribeResult =
  | { ok: true; subscriptionId: string; unsubscribeToken: string }
  | { ok: false; error: 'not_configured' | 'invalid_email' | 'consent_required' | 'db_error' };

export function newUnsubscribeToken(): string {
  return randomBytes(24).toString('hex');
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

/** Store a subscription and queue its confirmation email. */
export async function subscribeToAlerts(
  input: AlertSubscriptionInput,
): Promise<SubscribeResult> {
  if (!input.consent) return { ok: false, error: 'consent_required' };
  const email = input.email.trim().toLowerCase();
  if (!isValidEmail(email)) return { ok: false, error: 'invalid_email' };

  const admin = getSupabaseAdmin();
  if (!admin) return { ok: false, error: 'not_configured' };

  const token = newUnsubscribeToken();
  const { data, error } = await admin
    .from('alert_subscriptions')
    .upsert(
      {
        email,
        clinic_id: input.clinicId,
        postal_code: input.postalCode,
        consent_given_at: new Date().toISOString(),
        unsubscribe_token: token,
        is_active: true,
      },
      { onConflict: 'email,clinic_id' },
    )
    .select('id')
    .single();

  if (error || !data) {
    console.error('[alerts] subscribe failed:', error?.message);
    return { ok: false, error: 'db_error' };
  }
  return { ok: true, subscriptionId: data.id, unsubscribeToken: token };
}

/** One-tap unsubscribe. Returns true when a subscription was deactivated. */
export async function unsubscribeByToken(token: string): Promise<boolean> {
  const admin = getSupabaseAdmin();
  if (!admin) return false;
  const { data, error } = await admin
    .from('alert_subscriptions')
    .update({ is_active: false, unsubscribed_at: new Date().toISOString() })
    .eq('unsubscribe_token', token)
    .eq('is_active', true)
    .select('id');
  if (error) {
    console.error('[alerts] unsubscribe failed:', error.message);
    return false;
  }
  return (data?.length ?? 0) > 0;
}

/**
 * Queue alert emails for every active subscriber of a clinic.
 * Called when a clinic flips its status to Accepting in the portal.
 * Creates queue rows only — sending happens in scripts/process-alert-queue.ts
 * (or POST /api/alerts/process-queue) and only when the mailer is configured.
 */
export async function queueAlertsForClinic(clinicId: string): Promise<number> {
  const admin = getSupabaseAdmin();
  if (!admin) return 0;
  const { data: subs, error } = await admin
    .from('alert_subscriptions')
    .select('id')
    .eq('clinic_id', clinicId)
    .eq('is_active', true);
  if (error || !subs) {
    console.error('[alerts] queue lookup failed:', error?.message);
    return 0;
  }
  if (subs.length === 0) return 0;
  const rows = subs.map((s) => ({
    subscription_id: s.id,
    clinic_id: clinicId,
    status: 'pending',
  }));
  const { error: insertError } = await admin
    .from('alert_queue')
    .insert(rows);
  if (insertError) {
    console.error('[alerts] queue insert failed:', insertError.message);
    return 0;
  }
  return rows.length;
}
