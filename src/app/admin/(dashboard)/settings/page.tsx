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

      {/* Pages whose wording lives in the settings rather than in the
       * code. Each is long enough to deserve its own screen instead of
       * another section on this one. */}
      <nav aria-label="Editable pages" className="mt-8">
        <Link
          href="/admin/settings/about"
          className="flex min-h-11 flex-wrap items-center justify-between gap-3 border border-line/70 bg-porcelain px-4 py-3 hover:bg-bone/50"
        >
          <span>
            <span className="block text-[0.9375rem] text-graphite">
              The story page
            </span>
            <span className="block text-[0.75rem] text-stone">
              Every word and both photographs on /about
            </span>
          </span>
          <span aria-hidden="true" className="eyebrow text-sienna">
            Edit
          </span>
        </Link>
      </nav>

      <SettingsForm settings={settings} states={[...INDIAN_STATES]} />

      <div className="mt-14 border-t border-line/70 pt-10">
        <PaymentsForm config={payments} />
      </div>
    </div>
  );
}
