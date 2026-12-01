'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRightIcon, CheckIcon } from '@/components/ui/Icons';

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
      <p
        className="surface-text flex items-center gap-2 text-[0.875rem]"
        role="status"
      >
        <CheckIcon className="surface-accent h-4 w-4" />
        {message}
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} className={compact ? '' : 'max-w-md'} noValidate>
      <label htmlFor="newsletter-email" className="field-label">
        Email address
      </label>
      <div className="flex items-end gap-3">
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
          className="field surface-line flex-1 placeholder:opacity-60"
        />
        <button
          type="submit"
          disabled={state === 'sending'}
          className="surface-accent surface-line tap inline-flex shrink-0 items-center justify-center border transition-colors duration-500 hover:border-current disabled:opacity-40"
          aria-label="Subscribe"
        >
          <ArrowRightIcon className="h-4 w-4" />
        </button>
      </div>
      <p className="mt-3 text-[0.8125rem] leading-relaxed opacity-80">
        Just new pieces, once or twice a month. Unsubscribe from any email.{' '}
        <Link href="/policies/privacy" className="underline underline-offset-2">
          Privacy policy
        </Link>
      </p>

      {message && (
        <p
          id="newsletter-status"
          role="alert"
          className="mt-2 text-[0.8125rem] text-maroon"
        >
          {message}
        </p>
      )}
    </form>
  );
}
