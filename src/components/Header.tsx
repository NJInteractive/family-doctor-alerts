import Link from 'next/link';
import ThemeToggle from './ThemeToggle';
import NavLink from './NavLink';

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
          <NavLink href="/">Find a doctor</NavLink>
          <NavLink href="/how-it-works">How it works</NavLink>
          <NavLink href="/for-clinics">For clinics</NavLink>
          <NavLink href="/portal" className="keep">
            Clinic login
          </NavLink>
          <ThemeToggle />
        </nav>
      </div>
      <nav className="mobile-nav" aria-label="Mobile navigation">
        <NavLink href="/">Find a doctor</NavLink>
        <NavLink href="/how-it-works">How it works</NavLink>
        <NavLink href="/for-clinics">For clinics</NavLink>
        <NavLink href="/portal">Clinic login</NavLink>
      </nav>
    </header>
  );
}
