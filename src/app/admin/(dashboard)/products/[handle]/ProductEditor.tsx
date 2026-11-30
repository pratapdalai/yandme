'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';

import { saveProduct, type SaveState } from '../actions';

type VariantRow = {
  id: number;
  title: string;
  sku: string;
  pricePaise: number;
  stocked: number;
  reserved: number;
  backorder: boolean;
};

function SaveButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="btn btn-solid">
      {pending ? 'Saving…' : 'Save changes'}
    </button>
  );
}

export function ProductEditor({
  handle,
  title,
  summary,
  status,
  badge,
  featured,
  variants,
}: {
  handle: string;
  title: string;
  summary: string;
  status: string;
  badge: string;
  featured: boolean;
  variants: VariantRow[];
}) {
  const [state, formAction] = useActionState<SaveState, FormData>(
    saveProduct,
    {},
  );

  return (
    <form action={formAction} className="mt-10 space-y-10">
      <input type="hidden" name="handle" value={handle} />

      <section className="space-y-6">
        <h2 className="eyebrow text-stone">Details</h2>

        <div>
          <label htmlFor="title" className="field-label">Title</label>
          <input
            id="title"
            name="title"
            defaultValue={title}
            required
            maxLength={200}
            className="field"
          />
        </div>

        <div>
          <label htmlFor="summary" className="field-label">
            Summary <span className="normal-case tracking-normal">(one line, shown under the title)</span>
          </label>
          <input
            id="summary"
            name="summary"
            defaultValue={summary}
            maxLength={320}
            className="field"
          />
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="status" className="field-label">Status</label>
            <select id="status" name="status" defaultValue={status} className="field">
              <option value="draft">Draft &mdash; hidden from the shop</option>
              <option value="active">Active &mdash; on sale</option>
              <option value="archived">Archived</option>
            </select>
          </div>

          <div>
            <label htmlFor="badge" className="field-label">Badge</label>
            <select id="badge" name="badge" defaultValue={badge} className="field">
              <option value="">None</option>
              <option value="new">New</option>
              <option value="bestseller">Bestseller</option>
              <option value="limited">Limited</option>
              <option value="last_few">Last few</option>
            </select>
          </div>
        </div>

        <label className="flex items-center gap-3 text-[0.875rem] text-graphite">
          <input
            type="checkbox"
            name="featured"
            defaultChecked={featured}
            className="h-4 w-4 accent-[var(--color-ink)]"
          />
          Show on the home page
        </label>
      </section>

      <section>
        <h2 className="eyebrow text-stone">Sizes, prices and stock</h2>
        <p className="mt-2 text-[0.75rem] text-stone">
          Prices are in rupees. Stock is what is physically on the shelf &mdash;
          anything reserved for an order in progress is shown separately and is
          not editable here.
        </p>

        <div className="mt-5 overflow-x-auto no-scrollbar">
          <table className="w-full min-w-[34rem] border-collapse text-left text-[0.875rem]">
            <thead>
              <tr className="border-y border-line">
                <th scope="col" className="eyebrow py-3 pr-4 text-stone">Size</th>
                <th scope="col" className="eyebrow py-3 pr-4 text-stone">Price &#8377;</th>
                <th scope="col" className="eyebrow py-3 pr-4 text-stone">In stock</th>
                <th scope="col" className="eyebrow py-3 text-stone">Reserved</th>
              </tr>
            </thead>
            <tbody>
              {variants.map((variant) => (
                <tr key={variant.id} className="border-b border-line/70">
                  <td className="py-3 pr-4">
                    <span className="block">{variant.title}</span>
                    <span className="block text-[0.6875rem] text-stone">
                      {variant.sku}
                    </span>
                  </td>
                  <td className="py-3 pr-4">
                    <label htmlFor={`price_${variant.id}`} className="sr-only">
                      Price for size {variant.title}
                    </label>
                    <input
                      id={`price_${variant.id}`}
                      name={`price_${variant.id}`}
                      inputMode="decimal"
                      defaultValue={(variant.pricePaise / 100).toFixed(0)}
                      className="field w-28"
                    />
                  </td>
                  <td className="py-3 pr-4">
                    <label htmlFor={`stock_${variant.id}`} className="sr-only">
                      Stock for size {variant.title}
                    </label>
                    <input
                      id={`stock_${variant.id}`}
                      name={`stock_${variant.id}`}
                      inputMode="numeric"
                      defaultValue={variant.stocked}
                      className="field w-20"
                    />
                    {variant.backorder && (
                      <span className="mt-1 block text-[0.6875rem] text-stone">
                        backorders allowed
                      </span>
                    )}
                  </td>
                  <td className="py-3 text-stone">{variant.reserved}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-4 border-t border-line/70 pt-6">
        <SaveButton />
        {state.error && (
          <p role="alert" className="text-[0.8125rem] text-[#b4432c]">
            {state.error}
          </p>
        )}
        {state.ok && (
          <p role="status" className="text-[0.8125rem] text-sienna">
            Saved. The shop is updated.
          </p>
        )}
      </div>
    </form>
  );
}
