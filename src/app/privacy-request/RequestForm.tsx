'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';

import { CheckIcon } from '@/components/ui/Icons';
import { submitPrivacyRequest, type RequestState } from './actions';

const KINDS = [
  {
    id: 'access',
    label: 'Show me what you hold',
    hint: 'A copy of the personal data we have about you.',
  },
  {
    id: 'correction',
    label: 'Correct something',
    hint: 'A name, address or number that is wrong.',
  },
  {
    id: 'erasure',
    label: 'Delete my data',
    hint: 'Remove your details. Some order records must be kept for tax.',
  },
  {
    id: 'grievance',
    label: 'Raise a grievance',
    hint: 'You are unhappy with how we handled your data.',
  },
] as const;

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="btn-primary tap w-full sm:w-auto"
    >
      {pending ? 'Sending…' : 'Send request'}
    </button>
  );
}

export function RequestForm({ email }: { email: string }) {
  const [state, formAction] = useActionState<RequestState, FormData>(
    submitPrivacyRequest,
    {},
  );

  if (state.reference) {
    return (
      <div className="border border-line/70 bg-bone/40 p-6" role="status">
        <p className="flex items-center gap-2 text-[1.0625rem]">
          <CheckIcon className="h-5 w-5 text-sienna" />
          Request received.
        </p>
        <p className="mt-3 text-[0.9375rem] leading-relaxed text-graphite">
          Your reference is{' '}
          <strong className="font-normal tracking-wider">
            {state.reference}
          </strong>
          . Keep it &mdash; quote it if you write to us about this.
        </p>
        <p className="mt-3 text-[0.875rem] leading-relaxed text-stone">
          We will reply to the address you gave. If you do not hear from us,
          write to{' '}
          <a href={`mailto:${email}`} className="link-quiet">
            {email}
          </a>
          .
        </p>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-7">
      {/* Honeypot: hidden from people, catnip for bots. */}
      <div
        aria-hidden="true"
        className="absolute left-[-9999px] top-auto h-px w-px overflow-hidden"
      >
        <label htmlFor="pr-company">Company</label>
        <input
          id="pr-company"
          name="company"
          type="text"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>

      <fieldset>
        <legend className="field-label">What would you like us to do?</legend>
        <ul className="mt-3 space-y-3">
          {KINDS.map((kind, index) => (
            <li key={kind.id}>
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="radio"
                  name="kind"
                  value={kind.id}
                  defaultChecked={index === 2}
                  className="mt-1 h-4 w-4 accent-[var(--color-ink)]"
                />
                <span>
                  <span className="block text-[0.9375rem] text-graphite">
                    {kind.label}
                  </span>
                  <span className="mt-0.5 block text-[0.8125rem] text-stone">
                    {kind.hint}
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>

      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor="pr-email" className="field-label">
            Email you used with us *
          </label>
          <input
            id="pr-email"
            name="email"
            type="email"
            required
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="field field-boxed"
          />
          <p className="mt-1 text-[0.8125rem] text-stone">
            This is how we find your records.
          </p>
        </div>

        <div>
          <label htmlFor="pr-phone" className="field-label">
            Mobile, if you ordered by WhatsApp
          </label>
          <input
            id="pr-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="Optional"
            className="field field-boxed"
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="pr-name" className="field-label">
            Name
          </label>
          <input
            id="pr-name"
            name="name"
            autoComplete="name"
            placeholder="Optional"
            className="field field-boxed"
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="pr-detail" className="field-label">
            Anything else we should know?
          </label>
          <textarea
            id="pr-detail"
            name="detail"
            rows={4}
            placeholder="Optional"
            className="field field-boxed resize-y"
          />
        </div>
      </div>

      <p className="text-[0.8125rem] leading-relaxed text-stone">
        We use what you enter here only to find your records and answer this
        request, and we keep the request itself for two years so we can show
        it was dealt with. See our{' '}
        <Link href="/policies/privacy" className="link-quiet">
          privacy policy
        </Link>
        .
      </p>

      {state.error && (
        <p role="alert" className="text-[0.8125rem] text-maroon">
          {state.error}
        </p>
      )}

      <Submit />
    </form>
  );
}
