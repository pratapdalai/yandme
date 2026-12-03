'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CheckIcon } from '@/components/ui/Icons';

/* ==================================================================
 *  Newsletter
 *  ------------------------------------------------------------------
 *  One field, one button, and an answer either way.
 *
 *  The button was a 44px square with an arrow in it, outlined in
 *  --surface-line, beside a bright cream input. On the footer's noir
 *  band that is a faint box next to a lit one: the field looked like
 *  the control and the control looked like a divider, and the only
 *  thing naming the action was an aria-label. It is a solid gold
 *  SUBSCRIBE now, the same 48px as the field, which is also what
 *  .btn-primary does by itself on a dark tone.
 *
 *  Both answers are visible and both are announced. The error used to
 *  be text-maroon - a dark red chosen for ivory forms, 1.35:1 on
 *  noir - printed below the privacy note, two blocks from the field it
 *  was about. It sits directly under the row now, in a colour that
 *  reads on either surface.
 * ================================================================== */

type State = 'idle' | 'sending' | 'done' | 'error';

export function Newsletter({ compact = false }: { compact?: boolean }) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<State>('idle');
  const [message, setMessage] = useState('');

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state === 'sending') return;

    setState('sending');
    setMessage('');

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ intent: 'newsletter', email }),
      });
      const data = (await response.json()) as { message?: string };

      if (!response.ok) {
        setState('error');
        setMessage(data.message ?? 'That did not go through. Please try again.');
        return;
      }

      setState('done');
      setMessage(data.message ?? 'You are on the list.');
      setEmail('');
    } catch {
      setState('error');
      setMessage('Could not reach us just now. Please try again.');
    }
  }

  if (state === 'done') {
    return (
      /* A panel rather than a line of text. The form it replaces is
       * 130px of field, button and note; a single small sentence in
       * its place reads as the form having failed to render. */
      <div
        className="surface-line flex items-start gap-3 border p-4"
        role="status"
      >
        <CheckIcon className="surface-accent mt-0.5 h-4 w-4 shrink-0" />
        <span className="surface-text text-[0.875rem] leading-relaxed">
          {message}
        </span>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className={compact ? '' : 'max-w-md'} noValidate>
      <label htmlFor="newsletter-email" className="field-label">
        Email address
      </label>
      {/* items-stretch, not items-end. .field-boxed's min-height is
          48px but it renders at 52 - 16px text at 1.6, plus 12px of
          padding each side, plus the border - and .btn-primary's own
          min-height is 48, so an end-aligned row put a 48px button
          next to a 52px field and sat them on one edge instead of
          matching them. Stretching means the button is whatever the
          field is, at any text size. */}
      <div className="flex items-stretch gap-3">
        <input
          id="newsletter-email"
          type="email"
          name="email"
          required
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="send"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            if (state === 'error') setState('idle');
          }}
          placeholder="you@example.com"
          aria-invalid={state === 'error' ? true : undefined}
          aria-describedby={message ? 'newsletter-status' : undefined}
          className="field field-boxed surface-line flex-1"
        />
        {/* 48px, matching .field-boxed's min-height exactly, so the
            row has one baseline rather than two. */}
        <button
          type="submit"
          disabled={state === 'sending'}
          className="btn-primary shrink-0 px-6"
        >
          {state === 'sending' ? 'Sending…' : 'Subscribe'}
        </button>
      </div>

      {/* Directly under the row, before the small print - an error
          belongs next to the thing that caused it. */}
      {state === 'error' && message && (
        <p
          id="newsletter-status"
          role="alert"
          className="surface-error mt-3 text-[0.8125rem] leading-relaxed"
        >
          {message}
        </p>
      )}
      <p className="mt-3 text-[0.8125rem] leading-relaxed opacity-80">
        Just new pieces, once or twice a month. Unsubscribe from any email.{' '}
        <Link href="/policies/privacy" className="underline underline-offset-2">
          Privacy policy
        </Link>
      </p>

    </form>
  );
}
