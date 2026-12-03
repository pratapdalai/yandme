import Link from 'next/link';
import { redirect } from 'next/navigation';

import { getSessionUser } from '@/lib/admin-session';
import { can, ROLE_LABEL } from '@/lib/permissions';
import { site } from '@/config/site';
import { AccountMenu } from './AccountMenu';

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
        {/* Two rows rather than one.
         *
         * Eight navigation items and the account control do not fit on
         * a single line even on a wide screen, and a wrapping flex row
         * decides for itself which half drops - which is how "Sign
         * out" ended up on a second line under the navigation. Giving
         * the brand and the account menu their own row puts the
         * account where it belongs, top right, at every width. */}
        <div className="shell py-4">
          <div className="flex items-center justify-between gap-4">
            <Link
              href="/admin"
              className="font-display text-[1.25rem] tracking-[0.18em]"
            >
              {site.name}
            </Link>

            <AccountMenu
              name={user.name}
              email={user.email}
              roleLabel={ROLE_LABEL[user.role]}
            />
          </div>

          <nav aria-label="Admin" className="mt-1">
            <ul className="flex flex-wrap items-center gap-x-6 gap-y-1">
              {NAV.filter(
                (item) => !item.permission || can(user, item.permission),
              ).map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    /* link-sweep-tap, not a bare min-h-11: a 44px box
                     * on a .link-sweep drops its underline to the
                     * bottom of the box rather than under the words. */
                    className="eyebrow link-sweep link-sweep-tap text-graphite"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>

      <main className="shell py-10">{children}</main>
    </div>
  );
}
