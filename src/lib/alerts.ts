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
import { isMailerConfigured, sendAlertEmail } from './mailer';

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
/** Undo an unsubscribe (accidental one-tap click). Reactivates the alert. */
export async function reactivateByToken(token: string): Promise<boolean> {
  const admin = getSupabaseAdmin();
  if (!admin) return false;
  const { data, error } = await admin
    .from('alert_subscriptions')
    .update({ is_active: true, unsubscribed_at: null })
    .eq('unsubscribe_token', token)
    .select('id');
  if (error) {
    console.error('[alerts] reactivate failed:', error.message);
    return false;
  }
  return (data?.length ?? 0) > 0;
}

/** Look up an alert subscription by its unsubscribe token, for the
 *  unsubscribe confirmation page. Returns null for an unknown token. */
export async function getSubscriptionByToken(
  token: string,
): Promise<{ clinicName: string | null; isActive: boolean } | null> {
  const admin = getSupabaseAdmin();
  if (!admin) return null;
  const { data, error } = await admin
    .from('alert_subscriptions')
    .select('is_active, clinics(name)')
    .eq('unsubscribe_token', token)
    .maybeSingle();
  if (error || !data) return null;
  const clinics = data.clinics as { name: string } | { name: string }[] | null;
  const clinicName = Array.isArray(clinics) ? (clinics[0]?.name ?? null) : (clinics?.name ?? null);
  return { clinicName, isActive: Boolean(data.is_active) };
}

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

export interface ProcessQueueResult {
  ok: boolean;
  sent: number;
  failed: number;
  pending: number;
  note?: string;
  error?: string;
}

/**
 * Send pending alert emails, oldest first (max 50 per call).
 *
 * This is the single sending path, shared by:
 *   - the portal status route, which calls it immediately after queueing so
 *     an alert goes out when the clinic flips to Accepting, not whenever a
 *     cron next runs (on Vercel Hobby a cron can only run once a day, which
 *     would make "one email the moment a clinic starts accepting" false);
 *   - POST/GET /api/alerts/process-queue, the cron backstop for anything
 *     that failed or was queued while the mailer was unconfigured.
 *
 * If the mailer is not configured, nothing is sent and rows stay pending.
 */
export async function processAlertQueue(): Promise<ProcessQueueResult> {
  const admin = getSupabaseAdmin();
  if (!admin) {
    return { ok: false, sent: 0, failed: 0, pending: 0, error: 'not_configured' };
  }
  if (!isMailerConfigured()) {
    const { count } = await admin
      .from('alert_queue')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'pending');
    return {
      ok: true,
      sent: 0,
      failed: 0,
      pending: count ?? 0,
      note: 'Mailer is not configured — pending alerts were left queued, nothing was sent.',
    };
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
  const { data: rows, error } = await admin
    .from('alert_queue')
    .select('id, subscription_id, clinic_id')
    .eq('status', 'pending')
    .order('created_at', { ascending: true })
    .limit(50);

  if (error || !rows) {
    console.error('[alerts] queue read failed:', error?.message);
    return { ok: false, sent: 0, failed: 0, pending: 0, error: 'db_error' };
  }

  let sent = 0;
  let failed = 0;
  for (const row of rows) {
    const { data: sub } = await admin
      .from('alert_subscriptions')
      .select('email, unsubscribe_token, is_active')
      .eq('id', row.subscription_id)
      .single();
    const { data: clinic } = await admin
      .from('clinics')
      .select('name, area')
      .eq('id', row.clinic_id)
      .single();

    if (!sub || !sub.is_active || !clinic) {
      await admin.from('alert_queue').update({ status: 'skipped' }).eq('id', row.id);
      continue;
    }

    const result = await sendAlertEmail({
      to: sub.email,
      clinicName: clinic.name,
      clinicArea: clinic.area,
      unsubscribeUrl: `${siteUrl}/alerts/unsubscribe?token=${sub.unsubscribe_token}`,
    });

    if (result.sent) {
      await admin
        .from('alert_queue')
        .update({ status: 'sent', sent_at: new Date().toISOString() })
        .eq('id', row.id);
      sent += 1;
    } else {
      await admin
        .from('alert_queue')
        .update({ status: 'failed', error: result.reason ?? 'send_failed' })
        .eq('id', row.id);
      failed += 1;
    }
  }

  return { ok: true, sent, failed, pending: rows.length - sent - failed };
}
