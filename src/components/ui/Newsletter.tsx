'use client';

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
        className="flex items-center gap-2 text-[0.875rem] text-graphite"
        role="status"
      >
        <CheckIcon className="h-4 w-4 text-sienna" />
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
          autoComplete="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            if (state === 'error') setState('idle');
          }}
          placeholder="you@example.com"
          aria-invalid={state === 'error' ? true : undefined}
          aria-describedby={message ? 'newsletter-status' : undefined}
          className="field flex-1"
        />
        <button
          type="submit"
          disabled={state === 'sending'}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center border border-ink/25 transition-colors duration-500 hover:border-ink hover:bg-ink hover:text-porcelain disabled:opacity-40"
          aria-label="Subscribe"
        >
          <ArrowRightIcon className="h-4 w-4" />
        </button>
      </div>
      {message && (
        <p
          id="newsletter-status"
          role="alert"
          className="mt-2 text-[0.8125rem] text-[#b4432c]"
        >
          {message}
        </p>
      )}
    </form>
  );
}
