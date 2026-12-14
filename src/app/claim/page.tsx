import Link from 'next/link';
import ClaimForm from '@/components/ClaimForm';
import { getClinicById } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

/**
 * /claim — a clinic claims its listing or registers a new one, then pays
 * through Stripe checkout. Verification follows payment; the Verified
 * badge and portal login switch on only once the owner confirms the
 * clinic is real.
 */
export default async function ClaimPage({
  searchParams,
}: {
  searchParams: Promise<{ clinic?: string; cancelled?: string }>;
}) {
  const { clinic: clinicId, cancelled } = await searchParams;
  const clinic = clinicId ? await getClinicById(clinicId) : null;

  return (
    <section className="section">
      <div className="container">
        <h1>Claim your clinic</h1>
        {cancelled && (
          <p className="checkout-banner checkout-cancelled" role="status">
            <strong>Checkout cancelled.</strong> Nothing was charged and no
            subscription was started. You can claim your clinic whenever you
            are ready.
          </p>
        )}
        <div className="prose">
          <p>
            Verified clinics control their accepting status, appear first in
            search, send alerts to patients waiting nearby, and receive
            patient enrolment requests directly. The pilot is free for
            2 months, then $159/month per location. No per-patient fee, ever,
            and you can cancel anytime.
          </p>
          <p>
            After checkout we verify every claim, usually within one business
            day, then email your clinic login details.
          </p>
        </div>
        {clinicId && !clinic ? (
          <p>
            We could not find that listing. <Link href="/claim">Claim your
            clinic as a new listing</Link> instead, or{' '}
            <Link href="/">search the directory</Link>.
          </p>
        ) : clinic && clinic.tier === 'verified' ? (
          <p>
            <strong>{clinic.name}</strong> is already verified.{' '}
            <Link href="/portal">Go to the clinic login</Link>.
          </p>
        ) : (
          <ClaimForm clinicId={clinic?.id} clinicName={clinic?.name} />
        )}
        <p className="fine-print" style={{ marginTop: 24 }}>
          Already verified? <Link href="/portal">Clinic Login</Link>
        </p>
      </div>
    </section>
  );
}
