'use client';

import Link from 'next/link';

import { useState } from 'react';

import { CheckIcon } from '@/components/ui/Icons';
import { useSettings } from '@/components/SettingsProvider';

type Status = 'idle' | 'sending' | 'sent' | 'error';

type FieldErrors = Partial<Record<'name' | 'email' | 'message', string>>;

const TOPICS = [
  'A piece I have seen',
  'Sizing or fit',
  'A custom or made-to-order piece',
  'An existing order',
  'Wholesale or press',
  'Something else',
];

export function ContactForm() {
  const { email: contactEmail } = useSettings();
  const [status, setStatus] = useState<Status>('idle');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [serverMessage, setServerMessage] = useState('');

  function validate(data: FormData): FieldErrors {
    const next: FieldErrors = {};
    const name = String(data.get('name') ?? '').trim();
    const email = String(data.get('email') ?? '').trim();
    const message = String(data.get('message') ?? '').trim();

    if (name.length < 2) next.name = 'Please tell us your name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))
      next.email = 'That email address does not look right.';
    if (message.length < 10)
      next.message = 'A little more detail will help us answer properly.';

    return next;
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === 'sending') return;

    const form = event.currentTarget;
    const data = new FormData(form);

    const found = validate(data);
    setErrors(found);
    if (Object.keys(found).length) {
      const firstKey = Object.keys(found)[0];
      if (firstKey) {
        (form.elements.namedItem(firstKey) as HTMLElement | null)?.focus();
      }
      return;
    }

    setStatus('sending');
    setServerMessage('');

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          intent: 'enquiry',
          name: data.get('name'),
          email: data.get('email'),
          phone: data.get('phone'),
          topic: data.get('topic'),
          message: data.get('message'),
          // Honeypot - real people leave this empty.
          company: data.get('company'),
        }),
      });
      const payload = (await response.json()) as { message?: string };

      if (!response.ok) {
        setStatus('error');
        setServerMessage(
          payload.message ?? 'That did not send. Please try again.',
        );
        return;
      }

      setStatus('sent');
      setServerMessage(payload.message ?? '');
      form.reset();
    } catch {
      setStatus('error');
      setServerMessage(
        `Could not reach us just now. Please email ${contactEmail} instead.`,
      );
    }
  }

  if (status === 'sent') {
    return (
      <div
        role="status"
        className="border border-line/70 bg-bone/40 px-6 py-12 text-center"
      >
        <CheckIcon className="mx-auto h-7 w-7 text-sienna" />
        <h2 className="font-display mt-5 text-[1.75rem]">Thank you</h2>
        <p className="mx-auto mt-3 max-w-sm text-[0.875rem] leading-relaxed text-graphite">
          {serverMessage ||
            'Your message is with us. We reply to everything within one working day — usually sooner on WhatsApp.'}
        </p>
        <button
          type="button"
          onClick={() => {
            setStatus('idle');
            setServerMessage('');
          }}
          className="btn btn-outline mt-8"
        >
          Send another message
        </button>
      </div>
    );
  }

  const describe = (field: keyof FieldErrors) =>
    errors[field] ? `${field}-error` : undefined;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-7">
      {/* Honeypot - hidden from people, catnip for bots */}
      <div aria-hidden="true" className="absolute left-[-9999px] top-auto h-px w-px overflow-hidden">
        <label htmlFor="company">Company</label>
        <input id="company" name="company" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="grid gap-7 sm:grid-cols-2">
        <div>
          <label htmlFor="name" className="field-label">
            Your name *
          </label>
          <input
            id="name"
            name="name"
            type="text"
            required
            autoComplete="name"
            className="field field-boxed"
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={describe('name')}
          />
          {errors.name && (
            <p id="name-error" role="alert" className="mt-2 text-[0.8125rem] text-maroon">
              {errors.name}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="email" className="field-label">
            Email *
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="field field-boxed"
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={describe('email')}
          />
          {errors.email && (
            <p id="email-error" role="alert" className="mt-2 text-[0.8125rem] text-maroon">
              {errors.email}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="phone" className="field-label">
            Phone / WhatsApp
          </label>
          <input
            id="phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            className="field field-boxed"
            placeholder="Optional"
          />
        </div>

        <div>
          <label htmlFor="topic" className="field-label">
            What is it about?
          </label>
          <select id="topic" name="topic" className="field cursor-pointer" defaultValue={TOPICS[0]}>
            {TOPICS.map((topic) => (
              <option key={topic} value={topic}>
                {topic}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="message" className="field-label">
          Message *
        </label>
        <textarea
          id="message"
          name="message"
          rows={5}
          required
          className="field field-boxed resize-y"
          aria-invalid={errors.message ? true : undefined}
          aria-describedby={describe('message')}
        />
        {errors.message && (
          <p id="message-error" role="alert" className="mt-2 text-[0.8125rem] text-maroon">
            {errors.message}
          </p>
        )}
      </div>

      {/* What we collect and why, at the point of collection. */}
      <p className="text-[0.8125rem] leading-relaxed text-stone">
        We use what you write here only to answer you, and we delete
        enquiries after twelve months.{' '}
        <Link href="/policies/privacy" className="link-quiet">
          Privacy policy
        </Link>
        {' · '}
        <Link href="/privacy-request" className="link-quiet">
          See or delete your data
        </Link>
      </p>

      {status === 'error' && serverMessage && (
        <p role="alert" className="text-[0.8125rem] text-maroon">
          {serverMessage}
        </p>
      )}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <button type="submit" disabled={status === 'sending'} className="btn-primary tap">
          {status === 'sending' ? 'Sending…' : 'Send message'}
        </button>
        <p className="text-[0.8125rem] text-stone">
          We reply within one working day.
        </p>
      </div>
    </form>
  );
}
