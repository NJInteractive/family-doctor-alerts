'use client';

import Link from 'next/link';
import { useState } from 'react';
import ThemeToggle from './ThemeToggle';

export default function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link className="brand" href="/" onClick={closeMenu}>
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
          <button
            className="hamburger"
            type="button"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? '✕' : '☰'}
          </button>
        </nav>
      </div>
      {menuOpen && (
        <nav className="mobile-menu" aria-label="Mobile navigation">
          <Link href="/" onClick={closeMenu}>
            Find a doctor
          </Link>
          <Link href="/how-it-works" onClick={closeMenu}>
            How it works
          </Link>
          <Link href="/for-clinics" onClick={closeMenu}>
            For clinics
          </Link>
          <Link href="/portal" onClick={closeMenu}>
            Clinic login
          </Link>
        </nav>
      )}
    </header>
  );
}
