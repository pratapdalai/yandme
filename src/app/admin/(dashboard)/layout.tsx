import Link from 'next/link';
import { redirect } from 'next/navigation';

import { getSessionUser } from '@/lib/admin-session';
import { can, ROLE_LABEL } from '@/lib/permissions';
import { site } from '@/config/site';
import { signOut } from './actions';

/** Every admin page runs on demand - never cached, never prerendered. */
export const dynamic = 'force-dynamic';

const NAV = [
  { href: '/admin', label: 'Overview', permission: null },
  { href: '/admin/orders', label: 'Orders', permission: null },
  { href: '/admin/products', label: 'Products', permission: null },
  { href: '/admin/enquiries', label: 'Enquiries', permission: null },
  { href: '/admin/data-requests', label: 'Data requests', permission: null },
  { href: '/admin/team', label: 'Team', permission: 'team:manage' },
  { href: '/admin/settings', label: 'Settings', permission: 'team:manage' },
  /* Everyone, owner and staff alike: this page only ever changes your
   * own account, and staff should be able to protect theirs too. */
  { href: '/admin/security', label: 'Security', permission: null },
] as const;

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  /* The real gate. Middleware only checks that a cookie exists; this
   * resolves it against the database on every single request. */
  const user = await getSessionUser();
  if (!user) redirect('/admin/login');

  return (
    <div className="min-h-svh bg-bone/30">
      <header className="border-b border-line/70 bg-porcelain">
        <div className="shell flex flex-wrap items-center justify-between gap-4 py-4">
          <div className="flex items-center gap-8">
            <Link href="/admin" className="font-display text-[1.25rem] tracking-[0.18em]">
              {site.name}
            </Link>
            <nav aria-label="Admin">
              <ul className="flex items-center gap-6">
                {NAV.filter(
                  (item) => !item.permission || can(user, item.permission),
                ).map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} className="eyebrow link-sweep text-graphite">
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          <div className="flex items-center gap-5">
            <Link href="/" className="eyebrow text-stone link-sweep">
              View site
            </Link>
            <span className="hidden text-[0.75rem] text-stone sm:inline">
              {user.name} &middot; {ROLE_LABEL[user.role]}
            </span>
            <form action={signOut}>
              <button type="submit" className="eyebrow link-quiet text-stone">
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="shell py-10">{children}</main>
    </div>
  );
}
