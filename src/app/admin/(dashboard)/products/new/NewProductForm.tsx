'use client';

import { useActionState, useState } from 'react';
import { useFormStatus } from 'react-dom';

import {
  SIZES,
  rupeesToPaise,
  slugifyHandle,
  taxRateBpFor,
} from '@/lib/product-authoring';

import { createProduct, type CreateState } from '../actions';

type Collection = { id: number; label: string; suggestedSku: string };

function CreateButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="btn btn-solid">
      {pending ? 'Adding…' : 'Add the piece'}
    </button>
  );
}

export function NewProductForm({ collections }: { collections: Collection[] }) {
  const [state, formAction] = useActionState<CreateState, FormData>(
    createProduct,
    {},
  );

  const first = collections[0]!;

  const [title, setTitle] = useState('');
  const [handle, setHandle] = useState('');
  /* Once either field has been typed in by hand, it stops following
   * the thing it was derived from. Overwriting what someone has just
   * deliberately set is the sort of helpfulness that loses work. */
  const [handleEdited, setHandleEdited] = useState(false);
  const [sku, setSku] = useState(first.suggestedSku);
  const [skuEdited, setSkuEdited] = useState(false);
  const [price, setPrice] = useState('');
  const [madeToOrder, setMadeToOrder] = useState(false);

  const effectiveHandle = handleEdited ? handle : slugifyHandle(title);

  const pricePaise = rupeesToPaise(price);
  const gstLabel =
    pricePaise !== null && pricePaise > 0
      ? taxRateBpFor(pricePaise) === 500
        ? '5%'
        : '12%'
      : null;

  return (
    <form action={formAction} className="mt-10 max-w-[48rem] space-y-10">
      {/* ---- the piece --------------------------------------------- */}
      <section className="space-y-6">
        <h2 className="eyebrow text-stone">The piece</h2>

        <div>
          <label htmlFor="title" className="field-label">
            Name
          </label>
          <input
            id="title"
            name="title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
            maxLength={200}
            autoComplete="off"
            className="field"
          />
        </div>

        <div>
          <label htmlFor="handle" className="field-label">
            Web address{' '}
            <span className="normal-case tracking-normal">
              (made from the name — change it before saving if you want, not after)
            </span>
          </label>
          <input
            id="handle"
            name="handle"
            value={effectiveHandle}
            onChange={(event) => {
              setHandleEdited(true);
              setHandle(event.target.value);
            }}
            maxLength={160}
            autoComplete="off"
            spellCheck={false}
            className="field"
          />
          <p className="mt-1.5 text-[0.75rem] text-stone">
            yandm.in/product/{effectiveHandle || '…'}
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="categoryId" className="field-label">
              Collection
            </label>
            <select
              id="categoryId"
              name="categoryId"
              defaultValue={String(first.id)}
              onChange={(event) => {
                const next = collections.find(
                  (collection) => String(collection.id) === event.target.value,
                );
                if (next && !skuEdited) setSku(next.suggestedSku);
              }}
              className="field"
            >
              {collections.map((collection) => (
                <option key={collection.id} value={collection.id}>
                  {collection.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="sku" className="field-label">
              Style code
            </label>
            <input
              id="sku"
              name="sku"
              value={sku}
              onChange={(event) => {
                setSkuEdited(true);
                setSku(event.target.value.toUpperCase());
              }}
              required
              maxLength={60}
              autoComplete="off"
              spellCheck={false}
              className="field"
            />
            <p className="mt-1.5 text-[0.75rem] text-stone">
              Shown to customers and sent in the WhatsApp order.
            </p>
          </div>
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="colour" className="field-label">
              Colour
            </label>
            <input
              id="colour"
              name="colour"
              maxLength={120}
              autoComplete="off"
              className="field"
            />
          </div>
          <div>
            <label htmlFor="fabric" className="field-label">
              Fabric
            </label>
            <input
              id="fabric"
              name="fabric"
              maxLength={200}
              autoComplete="off"
              className="field"
            />
          </div>
        </div>
      </section>

      {/* ---- price -------------------------------------------------- */}
      <section className="space-y-6">
        <h2 className="eyebrow text-stone">Price</h2>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="price" className="field-label">
              Price &#8377;
            </label>
            <input
              id="price"
              name="price"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              inputMode="decimal"
              required
              maxLength={12}
              autoComplete="off"
              className="field"
            />
            <p className="mt-1.5 text-[0.75rem] text-stone">
              {gstLabel ? (
                <>
                  Includes GST at {gstLabel}, worked out from the price. This
                  goes on the invoice.
                </>
              ) : (
                'Indian retail prices include GST, so this is what the customer pays.'
              )}
            </p>
          </div>

          <div>
            <label htmlFor="compareAtPrice" className="field-label">
              Was &#8377;{' '}
              <span className="normal-case tracking-normal">(optional)</span>
            </label>
            <input
              id="compareAtPrice"
              name="compareAtPrice"
              inputMode="decimal"
              maxLength={12}
              autoComplete="off"
              className="field"
            />
            <p className="mt-1.5 text-[0.75rem] text-stone">
              Struck through beside the price. Leave blank if it is not reduced.
            </p>
          </div>
        </div>

        <div>
          <label htmlFor="hsnCode" className="field-label">
            HSN code{' '}
            <span className="normal-case tracking-normal">
              (optional, but a GST invoice needs it)
            </span>
          </label>
          <input
            id="hsnCode"
            name="hsnCode"
            inputMode="numeric"
            maxLength={12}
            autoComplete="off"
            className="field sm:w-48"
          />
          <p className="mt-1.5 text-[0.75rem] text-stone">
            Four, six or eight digits — ask your accountant. Women&rsquo;s
            garments are usually in the 6104&ndash;6106 range.
          </p>
        </div>
      </section>

      {/* ---- sizes -------------------------------------------------- */}
      <section className="space-y-6">
        <h2 className="eyebrow text-stone">Sizes and stock</h2>

        <fieldset>
          <legend className="field-label">Sizes cut</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {SIZES.map((size) => (
              <label
                key={size}
                className="flex min-h-11 cursor-pointer items-center gap-2.5 border border-line/70 px-3.5 text-[0.875rem] text-graphite has-[:checked]:border-ink has-[:checked]:bg-bone/60"
              >
                <input
                  type="checkbox"
                  name="sizes"
                  value={size}
                  className="h-4 w-4 accent-[var(--color-ink)]"
                />
                {size}
              </label>
            ))}
          </div>
          <p className="mt-2 text-[0.75rem] text-stone">
            One size row and one stock count is created for each. You can set
            them apart afterwards.
          </p>
        </fieldset>

        <div>
          <label htmlFor="openingStock" className="field-label">
            Opening stock, per size
          </label>
          <input
            id="openingStock"
            name="openingStock"
            inputMode="numeric"
            defaultValue="0"
            maxLength={6}
            autoComplete="off"
            className="field w-28"
          />
        </div>

        <div className="space-y-3">
          <label className="flex items-center gap-3 text-[0.875rem] text-graphite">
            <input
              type="checkbox"
              name="madeToOrder"
              checked={madeToOrder}
              onChange={(event) => setMadeToOrder(event.target.checked)}
              className="h-4 w-4 accent-[var(--color-ink)]"
            />
            Cut to order — can be bought with nothing on the shelf
          </label>

          {madeToOrder && (
            <div>
              <label htmlFor="leadTimeDays" className="field-label">
                Days to make
              </label>
              <input
                id="leadTimeDays"
                name="leadTimeDays"
                inputMode="numeric"
                maxLength={3}
                autoComplete="off"
                className="field w-28"
              />
            </div>
          )}
        </div>
      </section>

      {/* ---- words -------------------------------------------------- */}
      <section className="space-y-6">
        <h2 className="eyebrow text-stone">Description</h2>

        <div>
          <label htmlFor="summary" className="field-label">
            Summary{' '}
            <span className="normal-case tracking-normal">
              (one line, shown under the title)
            </span>
          </label>
          <input
            id="summary"
            name="summary"
            maxLength={320}
            autoComplete="off"
            className="field"
          />
        </div>

        <div>
          <label htmlFor="description" className="field-label">
            Description
          </label>
          <textarea
            id="description"
            name="description"
            rows={4}
            maxLength={4000}
            className="field"
          />
          <p className="mt-1.5 text-[0.75rem] text-stone">
            Two or three sentences. Also used for the page&rsquo;s search
            listing.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="details" className="field-label">
              Details
            </label>
            <textarea
              id="details"
              name="details"
              rows={5}
              className="field"
              placeholder={'Unlined\nSide seam pockets\nConcealed back zip'}
            />
            <p className="mt-1.5 text-[0.75rem] text-stone">
              One per line — each becomes a bullet.
            </p>
          </div>

          <div>
            <label htmlFor="care" className="field-label">
              Care
            </label>
            <textarea
              id="care"
              name="care"
              rows={5}
              className="field"
              placeholder={'Dry clean only\nWarm iron on reverse'}
            />
            <p className="mt-1.5 text-[0.75rem] text-stone">
              One per line.
            </p>
          </div>
        </div>

        <div>
          <label htmlFor="modelNote" className="field-label">
            Fit note{' '}
            <span className="normal-case tracking-normal">(optional)</span>
          </label>
          <input
            id="modelNote"
            name="modelNote"
            maxLength={320}
            autoComplete="off"
            className="field"
            placeholder="The model is 5'7&quot; and wears a size S"
          />
        </div>
      </section>

      {/* ---- publishing --------------------------------------------- */}
      <section className="space-y-6">
        <h2 className="eyebrow text-stone">Publishing</h2>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="status" className="field-label">
              Status
            </label>
            <select
              id="status"
              name="status"
              defaultValue="draft"
              className="field"
            >
              <option value="draft">Draft &mdash; hidden from the shop</option>
              <option value="active">Active &mdash; on sale</option>
            </select>
            <p className="mt-1.5 text-[0.75rem] text-stone">
              Drafts are the safe default: the piece has no photographs yet.
            </p>
          </div>

          <div>
            <label htmlFor="badge" className="field-label">
              Badge
            </label>
            <select id="badge" name="badge" defaultValue="" className="field">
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
            className="h-4 w-4 accent-[var(--color-ink)]"
          />
          Show on the home page
        </label>
      </section>

      <div className="flex flex-wrap items-center gap-4 border-t border-line/70 pt-6">
        <CreateButton />
        {state.error && (
          <p role="alert" className="text-[0.8125rem] text-maroon">
            {state.error}
          </p>
        )}
      </div>
    </form>
  );
}
