import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { badgeText, statusLabel } from '@/lib/clinics';
import { getClinicById, getClinics } from '@/lib/supabase';
import AlertSignup from '@/components/AlertSignup';
import RequestForm from '@/components/RequestForm';

/**
 * Clinic landing page. One page per clinic, shareable by the clinic itself.
 *
 * Verified clinics that are Accepting or on Waitlist get the request form:
 * the patient shares contact details, the request lands in the clinic's
 * portal inbox, and the clinic reviews and decides. Unverified listings
 * show their unconfirmed status plainly and carry the claim/correct/remove
 * path; they take no requests and no alerts, because there is no clinic
 * behind the listing yet to review anything.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const clinic = await getClinicById(id);
  if (!clinic) return { title: 'Clinic not found | Family Doctor Alerts' };
  return {
    title: `${clinic.name}, ${clinic.area} | Family Doctor Alerts`,
    description: `${clinic.name} in ${clinic.area}. ${statusLabel(clinic)}`,
  };
}

export default async function ClinicPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const clinic = await getClinicById(id);
  if (!clinic) notFound();
  const clinics = await getClinics();

  const badgeClass =
    clinic.tier === 'verified' && clinic.status === 'accepting'
      ? 'badge-accepting'
      : clinic.status === 'waitlist'
        ? 'badge-waitlist'
        : 'badge-paused';
  const takingRequests =
    clinic.tier === 'verified' &&
    (clinic.status === 'accepting' || clinic.status === 'waitlist');

  return (
    <section className="section">
      <div className="container">
        <p className="fine-print">
          <Link href="/">← All clinics</Link>
        </p>
        <div className="portal-card portal-wide">
          <div className="clinic-card-top">
            <h1>{clinic.name}</h1>
            <span className={`badge ${badgeClass}`}>{badgeText(clinic)}</span>
          </div>
          <p className="clinic-meta">
            {clinic.area} · {clinic.addressLine}
          </p>
          <p className={`status-line status-${clinic.status}`}>
            {statusLabel(clinic)}
          </p>
          {clinic.note && <p className="clinic-note">{clinic.note}</p>}
          <div className="clinic-tags" aria-label="Languages spoken">
            {clinic.languages.map((lang) => (
              <span key={lang} className="tag">
                {lang}
              </span>
            ))}
            {clinic.isSample && <span className="tag">Sample listing</span>}
          </div>

          {takingRequests ? (
            <>
              <h2>Request enrolment</h2>
              <p>
                Tell {clinic.name} you would like to become a patient. The
                clinic reviews every request against its own scope and
                capacity and invites, waitlists, or declines. Sending a
                request does not guarantee a doctor, and we share only the
                contact details you enter here, only with this clinic.
              </p>
              <RequestForm clinic={clinic} defaultOpen />
            </>
          ) : clinic.tier === 'verified' ? (
            <>
              <h2>Intake is paused</h2>
              <p>
                {clinic.name} is not taking new patient requests right now.
                Sign up below and we will send you an email when they start
                accepting again.
              </p>
              <AlertSignup clinics={clinics} defaultClinicId={clinic.id} />
            </>
          ) : (
            <>
              <h2>Status not confirmed</h2>
              <p>
                This listing was compiled from public sources and the clinic
                has not claimed it yet, so we cannot confirm whether they
                are accepting new patients. Please contact the clinic
                directly to ask.
              </p>
              <p className="fine-print">
                Is this your clinic?{' '}
                <Link href={`/claim?clinic=${clinic.id}`}>Claim your
                listing</Link> to control your status and receive patient
                requests, or contact us to correct or remove this listing.
              </p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
