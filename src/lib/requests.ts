// Patient requests + clinic numbers for Family Doctor Alerts.
//
// A patient request is the attribution record: it provably came through the
// site, lands in the clinic's portal inbox, and feeds the monthly numbers a
// clinic sees at renewal time. Contact details only, shared with the chosen
// clinic on express consent. No health information, no OHIP numbers, no
// free-text message field (see supabase/schema.sql patient_requests).
//
// All access is server-side with the service-role key; clinic ownership is
// verified in the portal API routes before anything here is called.

import type { SupabaseClient } from '@supabase/supabase-js';

export type PatientRequestStatus = 'new' | 'invited' | 'waitlisted' | 'declined';

/** Structured context a patient shares with a clinic. Deliberately no
 *  health information and no free text: postal code area, language and
 *  household size are the legitimate fit questions. */
export const REQUEST_LANGUAGES = [
  'English',
  'French',
  'Punjabi',
  'Hindi',
  'Urdu',
  'Mandarin',
  'Cantonese',
  'Spanish',
  'Portuguese',
  'Italian',
  'Arabic',
  'Tagalog',
  'Other',
] as const;

export const HOUSEHOLD_SIZES = ['Just me', '2 people', '3 or more people'] as const;

export const DOCTOR_PREFERENCES = ['No preference', 'Female doctor', 'Male doctor'] as const;

/** A declined patient may request again after this long. Circumstances and
 *  clinic capacity both change; a permanent block helps nobody. */
export const DECLINE_COOLDOWN_MONTHS = 6;

export interface PatientRequest {
  id: string;
  clinicId: string;
  patientName: string;
  patientEmail: string;
  patientPhone: string | null;
  postalArea: string | null;
  preferredLanguage: string | null;
  householdSize: string | null;
  doctorPreference: string | null;
  status: PatientRequestStatus;
  createdAt: string;
}

export interface ClinicNumbers {
  requestsThisMonth: number;
  requestsTotal: number;
  alertSubscribers: number;
  alertsSentThisMonth: number;
}

/** UTC month window [start, end) containing `date`, or the previous month
 *  when `previous` is true. Counts are labelled by month in the UI and the
 *  monthly email; the few hours of timezone offset at the boundary do not
 *  change what the numbers mean. */
export function monthWindow(
  date: Date,
  previous = false,
): { start: Date; end: Date; label: string } {
  const start = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - (previous ? 1 : 0), 1),
  );
  const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
  const label = start.toLocaleString('en-CA', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return { start, end, label };
}

/** The four numbers a clinic sees in the portal and the monthly email. */
export async function getClinicNumbers(
  admin: SupabaseClient,
  clinicId: string,
  window: { start: Date; end: Date },
): Promise<ClinicNumbers> {
  const startIso = window.start.toISOString();
  const endIso = window.end.toISOString();
  const count = async (
    label: string,
    query: PromiseLike<{ count: number | null; error: { message: string } | null }>,
  ): Promise<number> => {
    const { count: n, error } = await query;
    if (error) {
      console.error(`[numbers] ${label} count failed:`, error.message);
      return 0;
    }
    return n ?? 0;
  };
  const [requestsThisMonth, requestsTotal, alertSubscribers, alertsSentThisMonth] =
    await Promise.all([
      count(
        'requests this month',
        admin
          .from('patient_requests')
          .select('id', { count: 'exact', head: true })
          .eq('clinic_id', clinicId)
          .gte('created_at', startIso)
          .lt('created_at', endIso),
      ),
      count(
        'requests total',
        admin
          .from('patient_requests')
          .select('id', { count: 'exact', head: true })
          .eq('clinic_id', clinicId),
      ),
      count(
        'alert subscribers',
        admin
          .from('alert_subscriptions')
          .select('id', { count: 'exact', head: true })
          .eq('clinic_id', clinicId)
          .eq('is_active', true),
      ),
      count(
        'alerts sent this month',
        admin
          .from('alert_queue')
          .select('id', { count: 'exact', head: true })
          .eq('clinic_id', clinicId)
          .eq('status', 'sent')
          .gte('sent_at', startIso)
          .lt('sent_at', endIso),
      ),
    ]);
  return { requestsThisMonth, requestsTotal, alertSubscribers, alertsSentThisMonth };
}
