'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';

import { INDIAN_STATES } from '@/lib/tax';
import { placeOrder, type CheckoutState } from './actions';

function PlaceButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="btn btn-solid w-full">
      {pending ? 'Placing your order\u2026' : 'Place order'}
    </button>
  );
}

export function CheckoutForm() {
  const [state, formAction] = useActionState<CheckoutState, FormData>(
    placeOrder,
    {},
  );

  return (
    <form action={formAction} className="space-y-7">
      <div className="grid gap-6 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="fullName" className="field-label">Full name *</label>
          <input id="fullName" name="fullName" required autoComplete="name" className="field" />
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
            className="field"
          />
          <p className="mt-1 text-[0.6875rem] text-stone">
            We confirm the order and take payment on WhatsApp.
          </p>
        </div>

        <div>
          <label htmlFor="email" className="field-label">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" className="field" placeholder="Optional" />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="line1" className="field-label">Address *</label>
          <input id="line1" name="line1" required autoComplete="address-line1" className="field" />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="line2" className="field-label">
            Apartment, landmark
          </label>
          <input id="line2" name="line2" autoComplete="address-line2" className="field" placeholder="Optional" />
        </div>

        <div>
          <label htmlFor="city" className="field-label">City *</label>
          <input id="city" name="city" required autoComplete="address-level2" className="field" />
        </div>

        <div>
          <label htmlFor="state" className="field-label">State *</label>
          <select id="state" name="state" required defaultValue="" autoComplete="address-level1" className="field">
            <option value="" disabled>Choose a state</option>
            {INDIAN_STATES.map((stateName) => (
              <option key={stateName} value={stateName}>{stateName}</option>
            ))}
          </select>
          <p className="mt-1 text-[0.6875rem] text-stone">
            Decides the GST split on your invoice.
          </p>
        </div>

        <div>
          <label htmlFor="pincode" className="field-label">PIN code *</label>
          <input
            id="pincode"
            name="pincode"
            inputMode="numeric"
            required
            autoComplete="postal-code"
            maxLength={6}
            className="field"
          />
        </div>
      </div>

      <div>
        <label htmlFor="note" className="field-label">Anything we should know?</label>
        <textarea id="note" name="note" rows={3} className="field resize-y" placeholder="Optional - sizing notes, delivery instructions" />
      </div>

      {state.error && (
        <p role="alert" className="border border-[#b4432c]/30 bg-[#b4432c]/5 px-4 py-3 text-[0.8125rem] text-[#b4432c]">
          {state.error}
        </p>
      )}

      <PlaceButton />

      <p className="text-center text-[0.75rem] leading-relaxed text-stone">
        Placing the order holds your sizes for you. Nothing is charged here
        &mdash; we message you on WhatsApp to confirm and take payment.
      </p>
    </form>
  );
}
