import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'How it works — Family Doctor Alerts',
  description:
    'How Family Doctor Alerts works: search for accepting clinics, join a list or get an alert, and the clinic reviews every request itself.',
};

export default function HowItWorksPage() {
  return (
    <section className="section">
      <div className="container prose">
        <h1>How it works</h1>
        <p>
          Over 2 million people in Ontario don&apos;t have a family doctor.
          Finding one usually means phoning clinic after clinic — or waiting
          months on Health Care Connect. Family Doctor Alerts does the
          watching for you.
        </p>

        <h2>For patients</h2>
        <ol>
          <li>
            <strong>Search.</strong> Enter your postal code and language to
            see clinics near you that are accepting new patients, on a
            waitlist, or paused.
          </li>
          <li>
            <strong>Ask to join, or get an alert.</strong> Pick a clinic, or
            ask us to email you the moment any clinic in your area starts
            accepting. One email, no newsletters, unsubscribe in one tap.
          </li>
          <li>
            <strong>The clinic decides.</strong> Clinics review every request
            themselves, against their own scope and capacity, and invite,
            waitlist, or decline. Joining a list does not guarantee a doctor —
            and we never auto-accept anyone onto a doctor&apos;s list.
          </li>
        </ol>

        <h2>The clinic-decides model</h2>
        <p>
          Some doctors don&apos;t want to accept everyone — for example,
          patients whose needs fall outside what their practice can take on.
          So we don&apos;t filter patients out, and we don&apos;t decide who
          gets in. We send requests to the clinic; the clinic reviews each
          one and decides who to roster. Clinics can pause intake any time,
          and their listing updates immediately.
        </p>

        <h2>What we never hold</h2>
        <p>
          We hold no OHIP numbers and no health information — only your email
          address, so we can send the alert you asked for. Read the{' '}
          <Link href="/privacy">privacy policy</Link>.
        </p>

        <h2>Also worth doing</h2>
        <p>
          Register with{' '}
          <a
            href="https://www.ontario.ca/page/health-care-connect-find-family-doctor-or-nurse-practitioner"
            target="_blank"
            rel="noreferrer"
          >
            Health Care Connect
          </a>
          , Ontario&apos;s free service — it works alongside this site, not
          instead of it.
        </p>

        <p>
          <Link href="/">← Back to search</Link>
        </p>
      </div>
    </section>
  );
}
