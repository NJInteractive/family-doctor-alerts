/**
 * process-alert-queue.ts — CLI runner for the alert queue.
 *
 * Usage:  npm run process-queue
 *         (or call POST /api/alerts/process-queue, e.g. from Vercel Cron)
 *
 * Loads pending rows from `alert_queue`, sends each alert email via the
 * configured mailer (dedicated Gmail account), and marks rows sent/failed.
 * If the mailer is not configured, nothing is sent and pending rows stay
 * pending. Requires Supabase env vars; run with .env.local loaded, e.g.
 * via `npx tsx` with dotenv — Next.js loads .env.local automatically only
 * inside `next`, so this script reads it explicitly.
 *
 * Run it manually or on a schedule (every 15 minutes is plenty — alerts are
 * not time-critical to the minute). Do NOT run it before the mailer is
 * configured; it will simply report 0 sent.
 */

import 'dotenv/config';
import { getSupabaseAdmin } from '../src/lib/supabase';
import { sendAlertEmail, isMailerConfigured } from '../src/lib/mailer';

async function main() {
  const admin = getSupabaseAdmin();
  if (!admin) {
    console.error('Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local.');
    process.exit(1);
  }
  if (!isMailerConfigured()) {
    const { count } = await admin
      .from('alert_queue')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'pending');
    console.log(
      `Mailer is not configured (no dedicated Gmail yet). ${count ?? 0} alert(s) pending, nothing sent.`,
    );
    process.exit(0);
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
  const { data: rows, error } = await admin
    .from('alert_queue')
    .select('id, subscription_id, clinic_id')
    .eq('status', 'pending')
    .order('created_at', { ascending: true })
    .limit(50);

  if (error || !rows) {
    console.error('Queue read failed:', error?.message);
    process.exit(1);
  }
  if (rows.length === 0) {
    console.log('No pending alerts.');
    process.exit(0);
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
      unsubscribeUrl: `${siteUrl}/api/alerts/unsubscribe?token=${sub.unsubscribe_token}`,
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

  console.log(`Done. Sent: ${sent}, failed: ${failed}, checked: ${rows.length}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
