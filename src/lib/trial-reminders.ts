import { getSupabaseAdmin } from './supabase';
import { sendTrialEndingEmail } from './mailer';

/**
 * Trial check-in: about a week before a clinic's 60-day free trial ends,
 * email the clinic to confirm it is happy before the first charge
 * (Angad's promise, Dec 15, 2026). Runs from the daily cron. Each
 * subscription is reminded once (trial_reminder_sent_at).
 */
export async function sendTrialReminders(): Promise<{ sent: number }> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return { sent: 0 };

  const now = new Date();
  const inEightDays = new Date(now.getTime() + 8 * 24 * 60 * 60 * 1000);
  const { data: subs, error } = await supabase
    .from('subscriptions')
    .select('id, clinic_id, rate, trial_end')
    .eq('status', 'trialing')
    .is('trial_reminder_sent_at', null)
    .gt('trial_end', now.toISOString())
    .lte('trial_end', inEightDays.toISOString());
  if (error || !subs) {
    if (error) console.error('[trial-reminders] query failed', error);
    return { sent: 0 };
  }

  let sent = 0;
  for (const sub of subs) {
    const { data: clinic } = await supabase
      .from('clinics')
      .select('name, contact_email, is_sample')
      .eq('id', sub.clinic_id)
      .maybeSingle();
    if (!clinic?.contact_email || clinic.is_sample) continue;
    const trialEndDate = new Date(sub.trial_end as string).toLocaleDateString(
      'en-CA',
      { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'America/Toronto' },
    );
    const result = await sendTrialEndingEmail({
      to: clinic.contact_email,
      clinicName: clinic.name,
      trialEndDate,
      monthlyFee: sub.rate === 'later' ? '$199' : '$159',
    });
    if (result.sent) {
      sent += 1;
      await supabase
        .from('subscriptions')
        .update({ trial_reminder_sent_at: new Date().toISOString() })
        .eq('id', sub.id);
    }
  }
  return { sent };
}
