'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

export default function NavLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const isActive = pathname === href;
  const cls = [className, isActive ? 'active' : ''].filter(Boolean).join(' ');
  return (
    <Link href={href} className={cls || undefined} aria-current={isActive ? 'page' : undefined}>
      {children}
    </Link>
  );
}
