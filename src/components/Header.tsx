import Link from 'next/link';
import ThemeToggle from './ThemeToggle';

export default function Header() {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link className="brand" href="/">
          <span className="brand-mark" aria-hidden="true">
            ♥
          </span>
          <span>
            Family Doctor Alerts
            <small>ONTARIO · PROTOTYPE</small>
          </span>
        </Link>
        <nav className="site-nav" aria-label="Main navigation">
          <Link href="/">Find a doctor</Link>
          <Link href="/how-it-works">How it works</Link>
          <Link href="/for-clinics">For clinics</Link>
          <Link href="/portal" className="keep">
            Clinic login
          </Link>
          <ThemeToggle />
        </nav>
      </div>
      <nav className="mobile-nav" aria-label="Mobile navigation">
        <Link href="/">Find a doctor</Link>
        <Link href="/how-it-works">How it works</Link>
        <Link href="/for-clinics">For clinics</Link>
        <Link href="/portal">Clinic login</Link>
      </nav>
    </header>
  );
}
