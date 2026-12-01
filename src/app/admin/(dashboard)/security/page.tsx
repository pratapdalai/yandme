import { getSessionUser } from '@/lib/admin-session';
import { hasSecretsKey } from '@/lib/secret-box';
import { getStatus } from '@/lib/two-factor';
import { redirect } from 'next/navigation';

import { TwoFactorSetup } from './TwoFactorSetup';

export const metadata = { title: 'Security' };

const IST = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeZone: 'Asia/Kolkata',
});

export default async function AdminSecurity() {
  const user = await getSessionUser();
  if (!user) redirect('/admin/login');

  const status = await getStatus(user.id);

  return (
    <div className="max-w-3xl">
      <h1 className="display-sm font-display">Security</h1>
      <p className="mt-3 text-[0.9375rem] leading-relaxed text-graphite">
        Settings for your own account, {user.name}. Nobody else can change
        these for you &mdash; not even an owner.
      </p>

      <h2 className="eyebrow mt-10 text-stone">Two-factor authentication</h2>
      <div className="mt-4">
        <TwoFactorSetup
          enabled={status.enabled}
          enabledAt={status.enabledAt ? IST.format(status.enabledAt) : null}
          recoveryCodesLeft={status.recoveryCodesLeft}
          secretsKeyReady={hasSecretsKey()}
        />
      </div>
    </div>
  );
}
