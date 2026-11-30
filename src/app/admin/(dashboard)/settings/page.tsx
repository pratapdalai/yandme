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
        <p className="mt-6 border border-[#b4432c]/30 bg-[#b4432c]/5 px-4 py-3 text-[0.8125rem] leading-relaxed text-[#b4432c]">
          The WhatsApp number is still the placeholder shipped with the site.
          Every &ldquo;Order on WhatsApp&rdquo; button goes nowhere until it is
          replaced.
        </p>
      )}

      <SettingsForm settings={settings} states={[...INDIAN_STATES]} />

      <div className="mt-14 border-t border-line/70 pt-10">
        <PaymentsForm config={payments} />
      </div>
    </div>
  );
}
