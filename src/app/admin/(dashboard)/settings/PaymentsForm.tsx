'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';

import type { PaymentConfigPublic } from '@/lib/payments';
import {
  forgetPaymentSecret,
  savePayments,
  type SettingsState,
} from './actions';

function Save() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="btn btn-solid">
      {pending ? 'Saving…' : 'Save payment settings'}
    </button>
  );
}

function FromEnv() {
  return (
    <span className="ml-2 text-[0.6875rem] text-stone">
      set in the environment &mdash; that wins over anything typed here
    </span>
  );
}

export function PaymentsForm({ config }: { config: PaymentConfigPublic }) {
  const [state, action] = useActionState<SettingsState, FormData>(
    savePayments,
    {},
  );

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="font-display text-[1.5rem]">Payments</h2>
        <span
          className={`eyebrow px-2 py-1 text-[0.5625rem] ${
            config.ready
              ? 'bg-sienna-tint text-sienna-dark'
              : 'bg-bone text-graphite'
          }`}
        >
          {config.ready ? `live via razorpay (${config.mode})` : 'not taking payments'}
        </span>
      </div>

      <p className="mt-2 text-[0.8125rem] leading-relaxed text-graphite">
        Until this is switched on, checkout places the order and moves the
        conversation to WhatsApp. Nothing is charged on the site.
      </p>

      {!config.canStoreSecrets && (
        <p className="mt-5 border border-[#b4432c]/30 bg-[#b4432c]/5 px-4 py-3 text-[0.8125rem] leading-relaxed text-[#b4432c]">
          <strong className="font-normal">SECRETS_KEY is not set.</strong> Payment
          secrets are encrypted before they are stored, and that key is what
          encrypts them. Until it exists the secret fields below are refused
          &mdash; storing a key that can move money in plain text is not
          something to do quietly. Generate one with{' '}
          <code className="text-[0.75rem]">
            node -e &quot;console.log(require(&apos;crypto&apos;).randomBytes(32).toString(&apos;base64&apos;))&quot;
          </code>{' '}
          and add it to the environment.
        </p>
      )}

      <form action={action} className="mt-7 space-y-6">
        <label className="flex items-start gap-3 text-[0.875rem] text-graphite">
          <input
            type="checkbox"
            name="enabled"
            defaultChecked={config.enabled}
            className="mt-0.5 h-4 w-4 accent-[var(--color-ink)]"
          />
          <span>
            Take payments on the site
            <span className="mt-0.5 block text-[0.75rem] text-stone">
              Needs a key id and key secret, and a completed Razorpay KYC.
            </span>
          </span>
        </label>

        <div>
          <label htmlFor="mode" className="field-label">Mode</label>
          <select
            id="mode"
            name="mode"
            defaultValue={config.mode}
            className="field max-w-xs"
          >
            <option value="test">Test &mdash; nothing real is charged</option>
            <option value="live">Live &mdash; real money</option>
          </select>
        </div>

        <div>
          <label htmlFor="keyId" className="field-label">
            Key id
            {config.keyIdFromEnv && <FromEnv />}
          </label>
          <input
            id="keyId"
            name="keyId"
            defaultValue={config.keyId}
            placeholder="rzp_test_xxxxxxxxxxxx"
            className="field"
          />
          <p className="mt-1 text-[0.6875rem] text-stone">
            Public. It is sent to the browser to open the checkout.
          </p>
        </div>

        <div>
          <label htmlFor="keySecret" className="field-label">
            Key secret
            {config.keySecretFromEnv && <FromEnv />}
          </label>
          <input
            id="keySecret"
            name="keySecret"
            type="password"
            autoComplete="off"
            placeholder={
              config.keySecretMasked === 'not set'
                ? 'Paste the secret from your Razorpay dashboard'
                : `Currently ${config.keySecretMasked} — leave blank to keep it`
            }
            className="field"
          />
          <p className="mt-1 text-[0.6875rem] leading-relaxed text-stone">
            Encrypted before it is stored and never sent back to a browser,
            which is why it cannot be shown here. Leave blank to keep the
            current one.
          </p>
        </div>

        <div>
          <label htmlFor="webhookSecret" className="field-label">
            Webhook secret
            {config.webhookSecretFromEnv && <FromEnv />}
          </label>
          <input
            id="webhookSecret"
            name="webhookSecret"
            type="password"
            autoComplete="off"
            placeholder={
              config.webhookSecretMasked === 'not set'
                ? 'From Razorpay → Settings → Webhooks'
                : `Currently ${config.webhookSecretMasked} — leave blank to keep it`
            }
            className="field"
          />
          <p className="mt-1 text-[0.6875rem] leading-relaxed text-stone">
            Proves a webhook really came from Razorpay. Without it, anyone who
            finds the webhook URL could claim an order was paid.
          </p>
        </div>

        {state.error && (
          <p role="alert" className="text-[0.8125rem] text-[#b4432c]">
            {state.error}
          </p>
        )}
        {state.ok && (
          <p role="status" className="text-[0.8125rem] text-sienna">
            {state.ok}
          </p>
        )}

        <Save />
      </form>

      {(config.keySecretMasked !== 'not set' ||
        config.webhookSecretMasked !== 'not set') && (
        <div className="mt-6 flex flex-wrap gap-5 border-t border-line/60 pt-5">
          {config.keySecretMasked !== 'not set' && (
            <form action={forgetPaymentSecret}>
              <input type="hidden" name="which" value="keySecret" />
              <button type="submit" className="eyebrow link-quiet text-[#b4432c]">
                Forget stored key secret
              </button>
            </form>
          )}
          {config.webhookSecretMasked !== 'not set' && (
            <form action={forgetPaymentSecret}>
              <input type="hidden" name="which" value="webhookSecret" />
              <button type="submit" className="eyebrow link-quiet text-[#b4432c]">
                Forget stored webhook secret
              </button>
            </form>
          )}
        </div>
      )}
    </>
  );
}
