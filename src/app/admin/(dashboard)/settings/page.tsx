import Link from 'next/link';
import { redirect } from 'next/navigation';

import { getSessionUser } from '@/lib/admin-session';
import { getPaymentConfig } from '@/lib/payments';
import { can } from '@/lib/permissions';
import { getSettings, isPlaceholderNumber } from '@/lib/settings';
import { INDIAN_STATES } from '@/lib/tax';
import { PaymentsForm } from './PaymentsForm';
import { SettingsForm } from './SettingsForm';

export const metadata = { title: 'Settings' };

/** The pages whose content is edited rather than deployed. */
const EDITABLE_PAGES = [
  {
    href: '/admin/settings/home',
    title: 'The home page',
    note: 'The hero at the top and the story block below it',
  },
  {
    href: '/admin/settings/about',
    title: 'The story page',
    note: 'Every word and both photographs on /about',
  },
  {
    href: '/admin/settings/lookbook',
    title: 'The lookbook',
    note: 'Plates, captions, and the Instagram strip',
  },
  {
    href: '/admin/settings/contact',
    title: 'The contact page',
    note: 'Wording, the studio photograph and the questions',
  },
  {
    href: '/admin/settings/policies',
    title: 'Policies',
    note: 'Shipping and returns, privacy, terms of use',
  },
] as const;

export default async function AdminSettings() {
  const user = await getSessionUser();
  // The nav hides this from staff; typing the URL must not get past it.
  if (!user || !can(user, 'team:manage')) redirect('/admin');

  const [settings, payments] = await Promise.all([
    getSettings(),
    getPaymentConfig(),
  ]);

  return (
    <div className="max-w-3xl">
      <h1 className="font-display text-[2rem]">Settings</h1>
      <p className="mt-1 text-[0.8125rem] text-stone">
        Changes here take effect on the live site within a few seconds.
      </p>

      {isPlaceholderNumber(settings.whatsappNumber) && (
        <p className="mt-6 border border-maroon/30 bg-maroon/5 px-4 py-3 text-[0.8125rem] leading-relaxed text-maroon">
          The WhatsApp number is still the placeholder shipped with the site.
          Every &ldquo;Order on WhatsApp&rdquo; button goes nowhere until it is
          replaced.
        </p>
      )}

      {/* Pages whose wording and imagery live in the settings rather
       * than in the code. Each is long enough to deserve its own
       * screen instead of another section on this one. */}
      <nav aria-label="Editable pages" className="mt-8 space-y-2">
        {EDITABLE_PAGES.map((page) => (
          <Link
            key={page.href}
            href={page.href}
            className="flex min-h-11 flex-wrap items-center justify-between gap-3 border border-line/70 bg-porcelain px-4 py-3 hover:bg-bone/50"
          >
            <span>
              <span className="block text-[0.9375rem] text-graphite">
                {page.title}
              </span>
              <span className="block text-[0.75rem] text-stone">
                {page.note}
              </span>
            </span>
            <span aria-hidden="true" className="eyebrow text-sienna">
              Edit
            </span>
          </Link>
        ))}
      </nav>

      <SettingsForm settings={settings} states={[...INDIAN_STATES]} />

      <div className="mt-14 border-t border-line/70 pt-10">
        <PaymentsForm config={payments} />
      </div>
    </div>
  );
}
