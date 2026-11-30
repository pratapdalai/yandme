import type { Metadata } from 'next';

export const metadata: Metadata = {
  // The back office must never be indexed, in any circumstance.
  robots: { index: false, follow: false, nocache: true },
};

/* Deliberately thin: /admin/login lives under here too and must stay
 * reachable without a session. The auth check is in (dashboard)/layout. */
export default function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
