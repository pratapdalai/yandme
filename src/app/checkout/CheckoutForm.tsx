'use client';

import Link from 'next/link';

import { Checkbox } from '@/components/ui/Checkbox';
import { formatPrice } from '@/lib/format';
import { useActionState, useRef } from 'react';
import { useFormStatus } from 'react-dom';

import { ShieldIcon } from '@/components/ui/Icons';
import { INDIAN_STATES } from '@/lib/tax';
import { placeOrder, type CheckoutState } from './actions';

function PlaceButton({ className = 'w-full' }: { className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={`btn-primary tap ${className}`}
    >
      {pending ? 'Placing your order\u2026' : 'Place order'}
    </button>
  );
}

export function CheckoutForm({ totalPaise }: { totalPaise: number }) {
  const [state, formAction] = useActionState<CheckoutState, FormData>(
    placeOrder,
    {},
  );

  /* One key per filled-in form, generated once and reused on every
   * retry. That is the whole trick: a second submit carries the same
   * key, hits the unique index on the order and is recognised as the
   * same order rather than becoming a new one.
   *
   * useRef, not useState: regenerating it on a re-render would defeat
   * the point, and nothing visible depends on its value. */
  const idempotencyKey = useRef<string>(undefined);
  idempotencyKey.current ??= globalThis.crypto.randomUUID();

  return (
    <form action={formAction} className="space-y-7">
      <input type="hidden" name="idempotencyKey" value={idempotencyKey.current} />

      <div className="grid gap-6 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="fullName" className="field-label">Full name *</label>
          <input
            id="fullName"
            name="fullName"
            required
            autoComplete="name"
            autoCapitalize="words"
            enterKeyHint="next"
            className="field field-boxed"
          />
        </div>

        <div>
          <label htmlFor="phone" className="field-label">Mobile *</label>
          <input
            id="phone"
            name="phone"
            type="tel"
            inputMode="tel"
            required
            autoComplete="tel"
            placeholder="98765 43210"
            className="field field-boxed"
          />
          <p className="mt-1 text-[0.8125rem] text-stone">
            We confirm the order and take payment on WhatsApp.
          </p>
        </div>

        <div>
          <label htmlFor="email" className="field-label">Email (optional)</label>
          <input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="next"
                        className="field field-boxed"
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="line1" className="field-label">Address *</label>
          <input
            id="line1"
            name="line1"
            required
            autoComplete="address-line1"
            enterKeyHint="next"
            className="field field-boxed"
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="line2" className="field-label">
            Apartment, landmark (optional)
          </label>
          <input
            id="line2"
            name="line2"
            autoComplete="address-line2"
            enterKeyHint="next"
                        className="field field-boxed"
          />
        </div>

        <div>
          <label htmlFor="city" className="field-label">City *</label>
          <input
            id="city"
            name="city"
            required
            autoComplete="address-level2"
            autoCapitalize="words"
            enterKeyHint="next"
            className="field field-boxed"
          />
        </div>

        <div>
          <label htmlFor="state" className="field-label">State *</label>
          <select id="state" name="state" required defaultValue="" autoComplete="address-level1" className="field field-boxed">
            <option value="" disabled>Choose a state</option>
            {INDIAN_STATES.map((stateName) => (
              <option key={stateName} value={stateName}>{stateName}</option>
            ))}
          </select>
          <p className="mt-1 text-[0.8125rem] text-stone">
            Decides the GST split on your invoice.
          </p>
        </div>

        <div>
          <label htmlFor="pincode" className="field-label">PIN code *</label>
          <input
            id="pincode"
            name="pincode"
            inputMode="numeric"
            /* A PIN code is six digits, so the numeric pad with no
             * autocorrect is the right keyboard. pattern makes iOS
             * show the digits-only pad rather than the one with
             * punctuation. */
            pattern="[0-9]*"
            required
            autoComplete="postal-code"
            enterKeyHint="go"
            maxLength={6}
            className="field field-boxed"
          />
        </div>
      </div>

      <div>
        <label htmlFor="note" className="field-label">Anything we should know?</label>
        <textarea id="note" name="note" rows={3} className="field field-boxed resize-y" placeholder="Sizing notes, delivery instructions" />
      </div>

      {state.error && (
        <p role="alert" className="border border-maroon/30 bg-maroon/5 px-4 py-3 text-[0.8125rem] text-maroon">
          {state.error}
        </p>
      )}

      {/* The reassurance sits DIRECTLY above the button it reassures
          about. It was under the privacy paragraph, four blocks below
          - which is to say it answered "am I about to be charged?"
          only for someone who had already decided not to find out. */}
      <p className="flex items-start justify-center gap-2 text-center text-[0.8125rem] leading-relaxed text-stone">
        <ShieldIcon className="mt-px h-3.5 w-3.5 shrink-0 text-sienna" />
        <span>
          Nothing is charged here &mdash; we confirm on WhatsApp. Placing the
          order holds your sizes for you.
        </span>
      </p>

      <PlaceButton />

      {/* ------------------------------------------------------------
          DPDP: a separate, unticked box.
          ------------------------------------------------------------
          Consent to marketing must not be bundled with consent to
          process an order - they are different purposes, and someone
          buying a dress has not agreed to be emailed about the next
          one. Unticked by default, because a pre-ticked box is not
          consent that was given, only consent that was not noticed.
          ------------------------------------------------------------ */}
      <Checkbox
        name="marketingOptIn"
        value="yes"
        className="border border-line/70 bg-bone/30 p-4"
      >
        Email me when new pieces land. Optional, nothing to do with this
        order, and you can stop any time.
      </Checkbox>

      {/* What we collect and why, at the point of collection. */}
      <p className="text-[0.8125rem] leading-relaxed text-stone">
        We use your name, address and mobile to make and deliver this order
        and to talk to you about it on WhatsApp. We share the address with
        our courier. Invoices are kept as long as tax law requires; we keep
        nothing else longer than we need.{' '}
        <Link href="/policies/privacy" className="link-quiet">
          Privacy policy
        </Link>
        {' · '}
        <Link href="/privacy-request" className="link-quiet">
          See or delete your data
        </Link>
      </p>

      {/* The same action, parked at the bottom of a phone screen.
 
          Inside the form rather than beside it, so useFormStatus sees
          the same submission and the bar says "Placing..." at the same
          moment the button in the page does. A checkout form is long
          enough on a phone that the button is several screens from the
          field someone is filling in. */}
      <div className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line/70 bg-porcelain/95 backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="eyebrow text-stone">Total</p>
            <p className="mt-1 text-[0.9375rem]">{formatPrice(totalPaise)}</p>
          </div>
          <PlaceButton className="ml-auto min-w-0 flex-1" />
        </div>
      </div>
    </form>
  );
}
