import { getClinics } from '@/lib/supabase';
import ClinicSearch from '@/components/ClinicSearch';
import AlertSignup from '@/components/AlertSignup';
import Link from 'next/link';

/** Home / search page. Design: Jane-style prototype — soft mint rounded
 *  rectangle hero, headline "Find a family doctor near you", search card,
 *  clinic list (accepting first), alert signup band. */

// Listings must be fresh on every request: a clinic flipping its status
// in the portal has to show on the home page immediately, not at the
// next build. Without this the page is statically rendered at build time
// and serves the build-time snapshot of the clinics table.
export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const clinics = await getClinics();

  return (
    <>
      <section className="hero">
        <div className="container">
          <div className="hero-panel">
            <h1>Find a family doctor near you</h1>
            <p className="lede">
              See which clinics near you are accepting new patients, free,
              and get an email the moment a clinic in your area starts
              accepting.
            </p>
            <ClinicSearch clinics={clinics} />
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="alert-box">
            <div className="illo" aria-hidden="true">
              🔔
            </div>
            <h2>Get an alert when a spot opens near you</h2>
            <p>
              An email when a clinic in your area starts accepting. That&apos;s
              it. No newsletters, no spam, unsubscribe in one tap.
            </p>
            <AlertSignup clinics={clinics} />
          </div>

          <h2>How requests work</h2>
          <div className="steps">
            <div className="step">
              <div className="step-num">1</div>
              <h3>You ask to join</h3>
              <p>
                Pick a clinic, or ask to be alerted for any clinic near you.
                We only ever hold your email address.
              </p>
            </div>
            <div className="step">
              <div className="step-num">2</div>
              <h3>The clinic reviews</h3>
              <p>
                The clinic reviews every request itself, against its own scope
                and capacity, then invites, waitlists, or declines.
              </p>
            </div>
            <div className="step">
              <div className="step-num">3</div>
              <h3>You hear back</h3>
              <p>
                If the clinic invites you, you deal with the clinic directly.
                We never auto-accept anyone onto a doctor&apos;s list.
              </p>
            </div>
          </div>
          <p style={{ marginTop: 18 }}>
            <Link href="/how-it-works">How it works, in detail →</Link>
          </p>
        </div>
      </section>
    </>
  );
}
