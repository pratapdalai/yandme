'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';

import type { SiteSettings } from '@/lib/settings';
import { saveSiteSettings, type SettingsState } from './actions';

const ICONS = ['truck', 'return', 'shield', 'scissors'];

function Save() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="btn btn-solid">
      {pending ? 'Saving…' : 'Save settings'}
    </button>
  );
}

export function SettingsForm({
  settings,
  states,
}: {
  settings: SiteSettings;
  states: string[];
}) {
  const [state, action] = useActionState<SettingsState, FormData>(
    saveSiteSettings,
    {},
  );

  const rupees = (paise: number) => (paise / 100).toFixed(0);

  return (
    <form action={action} className="mt-10 space-y-12">
      {/* ---- contact ---- */}
      <section className="space-y-6">
        <div>
          <h2 className="eyebrow text-stone">How customers reach you</h2>
          <p className="mt-2 text-[0.75rem] text-stone">
            These appear in the header, the footer, on every product and in
            every WhatsApp message.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="whatsappNumber" className="field-label">
              WhatsApp number
            </label>
            <input
              id="whatsappNumber"
              name="whatsappNumber"
              defaultValue={settings.whatsappNumber}
              required
              className="field"
              placeholder="919876543210"
            />
            <p className="mt-1 text-[0.6875rem] leading-relaxed text-stone">
              Country code first, digits only. No +, spaces or dashes &mdash;
              the link is built from this exactly as typed.
            </p>
          </div>

          <div>
            <label htmlFor="whatsappDisplay" className="field-label">
              Shown as
            </label>
            <input
              id="whatsappDisplay"
              name="whatsappDisplay"
              defaultValue={settings.whatsappDisplay}
              className="field"
              placeholder="+91 98765 43210"
            />
          </div>

          <div>
            <label htmlFor="instagramHandle" className="field-label">
              Instagram handle
            </label>
            <input
              id="instagramHandle"
              name="instagramHandle"
              defaultValue={settings.instagramHandle}
              className="field"
              placeholder="yandm.in"
            />
          </div>

          <div>
            <label htmlFor="email" className="field-label">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              defaultValue={settings.email}
              className="field"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="location" className="field-label">Studio location</label>
            <input
              id="location"
              name="location"
              defaultValue={settings.location}
              className="field"
            />
          </div>
        </div>
      </section>

      {/* ---- brand ---- */}
      <section className="space-y-6">
        <h2 className="eyebrow text-stone">Brand</h2>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="brandName" className="field-label">Name</label>
            <input
              id="brandName"
              name="brandName"
              defaultValue={settings.brandName}
              required
              className="field"
            />
          </div>
          <div>
            <label htmlFor="tagline" className="field-label">Tagline</label>
            <input
              id="tagline"
              name="tagline"
              defaultValue={settings.tagline}
              className="field"
            />
          </div>
        </div>

        <div>
          <label htmlFor="description" className="field-label">
            Description
          </label>
          <textarea
            id="description"
            name="description"
            rows={3}
            defaultValue={settings.description}
            className="field resize-y"
          />
          <p className="mt-1 text-[0.6875rem] text-stone">
            Used as the meta description and when the site is shared.
          </p>
        </div>

        <div>
          <label htmlFor="announcements" className="field-label">
            Announcement bar
          </label>
          <textarea
            id="announcements"
            name="announcements"
            rows={4}
            defaultValue={settings.announcements.join('\n')}
            className="field resize-y"
          />
          <p className="mt-1 text-[0.6875rem] text-stone">
            One line each, up to six. They rotate in the bar above the header.
          </p>
        </div>
      </section>

      {/* ---- trust points ---- */}
      <section className="space-y-5">
        <div>
          <h2 className="eyebrow text-stone">Promises beside the goods</h2>
          <p className="mt-2 text-[0.75rem] text-stone">
            The four points shown on the shop and product pages. Leave a title
            blank to drop that one.
          </p>
        </div>

        {[0, 1, 2, 3].map((i) => {
          const point = settings.trustPoints[i];
          return (
            <div key={i} className="grid gap-3 border border-line/70 bg-porcelain p-4 sm:grid-cols-[7rem_1fr_1.4fr]">
              <div>
                <label htmlFor={`trustIcon${i}`} className="field-label">Icon</label>
                <select
                  id={`trustIcon${i}`}
                  name={`trustIcon${i}`}
                  defaultValue={point?.icon ?? 'shield'}
                  className="field"
                >
                  {ICONS.map((icon) => (
                    <option key={icon} value={icon}>{icon}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor={`trustTitle${i}`} className="field-label">Title</label>
                <input
                  id={`trustTitle${i}`}
                  name={`trustTitle${i}`}
                  defaultValue={point?.title ?? ''}
                  className="field"
                />
              </div>
              <div>
                <label htmlFor={`trustBody${i}`} className="field-label">Detail</label>
                <input
                  id={`trustBody${i}`}
                  name={`trustBody${i}`}
                  defaultValue={point?.body ?? ''}
                  className="field"
                />
              </div>
            </div>
          );
        })}
      </section>

      {/* ---- commerce ---- */}
      <section className="space-y-6">
        <h2 className="eyebrow text-stone">Shipping and tax</h2>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="freeShipping" className="field-label">
              Free shipping from &#8377;
            </label>
            <input
              id="freeShipping"
              name="freeShipping"
              inputMode="decimal"
              defaultValue={rupees(settings.freeShippingThresholdPaise)}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="flatShipping" className="field-label">
              Shipping below that &#8377;
            </label>
            <input
              id="flatShipping"
              name="flatShipping"
              inputMode="decimal"
              defaultValue={rupees(settings.shippingFlatPaise)}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="sellerState" className="field-label">
              Registered state
            </label>
            <select
              id="sellerState"
              name="sellerState"
              defaultValue={settings.sellerState}
              className="field"
            >
              {states.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <p className="mt-1 text-[0.6875rem] leading-relaxed text-stone">
              Decides CGST + SGST versus IGST on new orders. Invoices already
              issued keep the split they were created with.
            </p>
          </div>
          <div>
            <label htmlFor="gstin" className="field-label">GSTIN</label>
            <input
              id="gstin"
              name="gstin"
              defaultValue={settings.gstin}
              className="field"
              placeholder="Once registered"
            />
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-4 border-t border-line/70 pt-6">
        <Save />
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
      </div>
    </form>
  );
}
