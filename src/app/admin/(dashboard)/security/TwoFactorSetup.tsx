'use client';

import { useActionState, useState, useTransition } from 'react';
import { useFormStatus } from 'react-dom';

import {
  confirmSetup,
  startSetup,
  turnOff,
  type SecurityState,
} from './actions';

/* ==================================================================
 *  Two-factor setup
 *  ------------------------------------------------------------------
 *  Three states on one screen: off, mid-enrolment, and on.
 *
 *  The recovery codes are shown exactly once, immediately after
 *  enrolment, because only their hashes are kept. The screen says so
 *  plainly rather than letting someone discover it later.
 * ================================================================== */

function Submit({ idle, busy }: { idle: string; busy: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="btn btn-solid">
      {pending ? busy : idle}
    </button>
  );
}

function RecoveryCodes({ codes }: { codes: string[] }) {
  const [copied, setCopied] = useState(false);

  return (
    <div className="border border-sienna/40 bg-sienna-tint/50 p-6">
      <h3 className="font-display text-[1.25rem]">
        Save these recovery codes now
      </h3>
      <p className="mt-2 text-[0.875rem] leading-relaxed text-graphite">
        Each one works once, instead of a six-digit code, if you lose your
        phone. <strong className="font-normal">This is the only time they
        are shown</strong> &mdash; only scrambled versions are stored, so we
        cannot show them again. Print them, or put them in a password
        manager.
      </p>

      <ul className="mt-5 grid grid-cols-2 gap-x-6 gap-y-2 font-mono text-[0.9375rem] sm:grid-cols-2">
        {codes.map((code) => (
          <li key={code} className="tracking-wider">
            {code}
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={() => {
          navigator.clipboard
            ?.writeText(codes.join('\n'))
            .then(() => setCopied(true))
            .catch(() => setCopied(false));
        }}
        className="eyebrow link-quiet mt-6 text-sienna-dark"
      >
        {copied ? 'Copied' : 'Copy all'}
      </button>
    </div>
  );
}

export function TwoFactorSetup({
  enabled,
  enabledAt,
  recoveryCodesLeft,
  secretsKeyReady,
}: {
  enabled: boolean;
  enabledAt: string | null;
  recoveryCodesLeft: number;
  secretsKeyReady: boolean;
}) {
  const [setup, setSetup] = useState<SecurityState | null>(null);
  const [starting, startTransition] = useTransition();

  const [confirmState, confirmAction] = useActionState<SecurityState, FormData>(
    confirmSetup,
    {},
  );
  const [offState, offAction] = useActionState<SecurityState, FormData>(
    turnOff,
    {},
  );

  // Codes exist only in the moment after enrolment succeeds.
  if (confirmState.recoveryCodes) {
    return <RecoveryCodes codes={confirmState.recoveryCodes} />;
  }

  /* ---- mid-enrolment ---------------------------------------------- */

  const pending = confirmState.secret
    ? { secret: confirmState.secret, uri: confirmState.uri }
    : setup?.secret
      ? { secret: setup.secret, uri: setup.uri }
      : null;

  if (pending?.secret) {
    return (
      <div className="border border-line/70 p-6">
        <h3 className="font-display text-[1.25rem]">
          Scan this with your authenticator app
        </h3>
        <p className="mt-2 text-[0.875rem] leading-relaxed text-graphite">
          Google Authenticator, Authy, 1Password &mdash; any of them. Then
          type the six digits it shows to prove it worked.
        </p>

        <div className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-start">
          {/* No query string: the route reads the secret from your own
              session, so this cannot be pointed at anything else. The
              cache-buster only stops the browser reusing a previous
              setup's image. */}
          <img
            src={`/admin/security/qr?v=${encodeURIComponent(pending.secret.slice(-6))}`}
            alt="QR code for your authenticator app"
            width={180}
            height={180}
            className="shrink-0 border border-line bg-white p-2"
          />

          <div className="min-w-0">
            <p className="eyebrow text-stone">Or type this key by hand</p>
            <p className="mt-2 break-all font-mono text-[0.875rem] tracking-wider">
              {pending.secret}
            </p>

            <form action={confirmAction} className="mt-6 space-y-4">
              <input type="hidden" name="secret" value={pending.secret} />
              <input type="hidden" name="uri" value={pending.uri ?? ''} />
              <div>
                <label htmlFor="setup-code" className="field-label">
                  Six-digit code
                </label>
                <input
                  id="setup-code"
                  name="code"
                  required
                  autoFocus
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  maxLength={8}
                  placeholder="123456"
                  className="field field-boxed max-w-[12rem] text-center text-[1.125rem] tracking-[0.3em]"
                />
              </div>

              {confirmState.error && (
                <p role="alert" className="text-[0.8125rem] text-maroon">
                  {confirmState.error}
                </p>
              )}

              <Submit idle="Turn on" busy="Checking…" />
            </form>
          </div>
        </div>
      </div>
    );
  }

  /* ---- already on --------------------------------------------------- */

  if (enabled) {
    return (
      <div className="border border-line/70 p-6">
        <p className="text-[0.9375rem] text-graphite">
          Two-factor authentication is <strong className="font-normal">on</strong>
          {enabledAt ? ` since ${enabledAt}` : ''}.
        </p>
        <p className="mt-2 text-[0.875rem] text-stone">
          {recoveryCodesLeft} recovery code
          {recoveryCodesLeft === 1 ? '' : 's'} left.
          {recoveryCodesLeft <= 2 &&
            ' Turn it off and on again to get a fresh set.'}
        </p>

        {offState.done ? (
          <p role="status" className="mt-5 text-[0.875rem] text-sienna-dark">
            {offState.done} Reload to set it up again.
          </p>
        ) : (
          <form action={offAction} className="mt-6 space-y-3">
            <label htmlFor="confirm-off" className="field-label">
              Type &ldquo;turn off&rdquo; to switch it off
            </label>
            <input
              id="confirm-off"
              name="confirm"
              className="field field-boxed max-w-[14rem]"
              placeholder="turn off"
            />
            {offState.error && (
              <p role="alert" className="text-[0.8125rem] text-maroon">
                {offState.error}
              </p>
            )}
            <button type="submit" className="btn btn-outline">
              Turn off
            </button>
          </form>
        )}
      </div>
    );
  }

  /* ---- off ----------------------------------------------------------- */

  return (
    <div className="border border-line/70 p-6">
      <p className="text-[0.9375rem] leading-relaxed text-graphite">
        Two-factor authentication is off. With it on, signing in needs your
        password <em>and</em> a six-digit code from your phone &mdash; so a
        stolen password is not enough on its own.
      </p>

      {!secretsKeyReady && (
        <p className="mt-4 border border-maroon/30 bg-maroon/5 px-4 py-3 text-[0.8125rem] leading-relaxed text-maroon">
          SECRETS_KEY is not set on the server. It is needed to store the
          authenticator secret safely, so setup is unavailable until it is.
        </p>
      )}

      {setup?.error && (
        <p role="alert" className="mt-4 text-[0.8125rem] text-maroon">
          {setup.error}
        </p>
      )}

      <button
        type="button"
        disabled={starting || !secretsKeyReady}
        onClick={() =>
          startTransition(async () => {
            setSetup(await startSetup());
          })
        }
        className="btn btn-solid mt-6"
      >
        {starting ? 'Preparing…' : 'Set up two-factor'}
      </button>
    </div>
  );
}
