import Link from 'next/link';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <nav aria-label="Footer">
          <Link href="/how-it-works">How it works</Link>
          <Link href="/for-clinics">For clinics</Link>
          <Link href="/privacy">Privacy policy</Link>
          <Link href="/terms">Terms of service</Link>
          <Link href="/portal">Clinic login</Link>
        </nav>
        <p>
          Family Doctor Alerts helps patients in Ontario find a family doctor
          who is accepting new patients, and alerts them when a clinic in
          their area starts accepting.
        </p>
        <p>
          We hold no OHIP numbers and no health information. Clinics review
          every request themselves and decide who to invite. Joining a list
          never guarantees a doctor. Listings marked “sample” are sample data
          for demonstration, not real clinics.
        </p>
        <p>
          Patients can also register with{' '}
          <a
            href="https://www.ontario.ca/page/health-care-connect-find-family-doctor-or-nurse-practitioner"
            target="_blank"
            rel="noreferrer"
          >
            Health Care Connect
          </a>
          , Ontario&apos;s free service for finding a family doctor.
        </p>
      </div>
    </footer>
  );
}
