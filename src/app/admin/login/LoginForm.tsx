'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';

import { login, submitCode, type LoginState } from './actions';

function SubmitButton({ idle, busy }: { idle: string; busy: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="btn btn-solid w-full">
      {pending ? busy : idle}
    </button>
  );
}

/* ==================================================================
 *  Sign in
 *  ------------------------------------------------------------------
 *  One or two steps, depending on whether the account has two-factor
 *  turned on. The password step says only `needsCode: true` on
 *  success - no name, no hint about the account - so the second
 *  screen reveals nothing to someone who guessed a password and
 *  cannot go further.
 * ================================================================== */

function CodeStep({
  next,
  initialError,
}: {
  next: string;
  initialError?: string;
}) {
  const [state, formAction] = useActionState<LoginState, FormData>(
    submitCode,
    { needsCode: true, error: initialError },
  );

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="next" value={next} />

      <div>
        <label htmlFor="code" className="field-label">
          Six-digit code
        </label>
        <input
          id="code"
          name="code"
          type="text"
          required
          autoFocus
          /* one-time-code lets a phone offer the code from the
           * authenticator app or an SMS without the person typing it. */
          autoComplete="one-time-code"
          inputMode="numeric"
          enterKeyHint="go"
          maxLength={32}
          placeholder="123456"
          className="field field-boxed text-center text-[1.25rem] tracking-[0.3em]"
        />
        <p className="mt-2 text-[0.75rem] leading-relaxed text-stone">
          From your authenticator app. Lost your phone? Type one of your
          recovery codes instead.
        </p>
      </div>

      {state.error && (
        <p role="alert" className="text-[0.8125rem] text-maroon">
          {state.error}
        </p>
      )}

      <SubmitButton idle="Verify" busy="Checking…" />
    </form>
  );
}

export function LoginForm({ next }: { next?: string }) {
  const [state, formAction] = useActionState<LoginState, FormData>(login, {});
  const target = next ?? '/admin';

  if (state.needsCode) {
    return <CodeStep next={target} initialError={state.error} />;
  }

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="next" value={target} />

      <div>
        <label htmlFor="email" className="field-label">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="username"
          autoFocus
          className="field field-boxed"
        />
      </div>

      <div>
        <label htmlFor="password" className="field-label">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className="field field-boxed"
        />
      </div>

      {state.error && (
        <p role="alert" className="text-[0.8125rem] text-maroon">
          {state.error}
        </p>
      )}

      <SubmitButton idle="Sign in" busy="Signing in…" />
    </form>
  );
}
