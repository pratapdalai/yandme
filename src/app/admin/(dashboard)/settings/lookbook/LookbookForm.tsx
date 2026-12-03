'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';

import type { LookbookContent } from '@/lib/settings';

import { ImageField } from '../_shared/ImageField';
import { saveLookbook, type LookbookState } from './actions';
import { MAX_PLATES, MAX_TILES } from './limits';

function SaveButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="btn btn-solid">
      {pending ? 'Saving…' : 'Save the lookbook'}
    </button>
  );
}

export function LookbookForm({
  lookbook,
  pieces,
  maxBytes,
}: {
  lookbook: LookbookContent;
  /** Handles and names of the live catalogue, for the link dropdown. */
  pieces: { handle: string; title: string }[];
  maxBytes: number;
}) {
  const [state, formAction] = useActionState<LookbookState, FormData>(
    saveLookbook,
    {},
  );

  return (
    <form action={formAction} className="mt-10 max-w-[48rem] space-y-10">
      {/* ---- the volume -------------------------------------------- */}
      <section className="space-y-6">
        <h2 className="eyebrow text-stone">The volume</h2>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="season" className="field-label">
              Volume
            </label>
            <input
              id="season"
              name="season"
              defaultValue={lookbook.season}
              maxLength={60}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="title" className="field-label">
              Title
            </label>
            <input
              id="title"
              name="title"
              defaultValue={lookbook.title}
              maxLength={120}
              className="field"
            />
          </div>
        </div>

        <div>
          <label htmlFor="standfirst" className="field-label">
            Introduction
          </label>
          <textarea
            id="standfirst"
            name="standfirst"
            rows={4}
            defaultValue={lookbook.standfirst}
            maxLength={800}
            className="field"
          />
        </div>

        <ImageField
          slot="cover"
          label="Cover photograph"
          note="Full width across the top of the page, with the title set on it. Landscape — it is cropped to the width of the screen."
          initialSrc={lookbook.coverSrc}
          maxBytes={maxBytes}
          ratio="16 / 9"
        />

        <div>
          <label htmlFor="coverAlt" className="field-label">
            Cover description
          </label>
          <input
            id="coverAlt"
            name="coverAlt"
            defaultValue={lookbook.coverAlt}
            maxLength={320}
            className="field"
          />
        </div>

        <div>
          <label htmlFor="credits" className="field-label">
            Credits
          </label>
          <textarea
            id="credits"
            name="credits"
            rows={4}
            defaultValue={lookbook.credits.join('\n')}
            className="field"
          />
          <p className="mt-1.5 text-[0.75rem] text-stone">
            One per line &mdash; photography, styling, hair and make-up.
          </p>
        </div>
      </section>

      {/* ---- plates -------------------------------------------------- */}
      <section className="space-y-6">
        <h2 className="eyebrow text-stone">Plates</h2>
        <p className="text-[0.75rem] leading-relaxed text-stone">
          Shown in this order. The first is the opening plate. Numbering
          follows the order here, so removing one does not leave a gap in
          the sequence. A plate with no photograph is skipped, which is how
          you remove one.
        </p>

        <ol className="space-y-5">
          {Array.from({ length: MAX_PLATES }, (_, index) => {
            const plate = lookbook.looks[index];
            return (
              <li
                key={index}
                className="space-y-3 border border-line/70 bg-porcelain p-4"
              >
                <p className="eyebrow text-sienna">
                  Plate {String(index + 1).padStart(2, '0')}
                </p>

                <ImageField
                  slot={`plate${index}`}
                  label="Photograph"
                  note="Any size — it is resized here, and its dimensions are recorded so the page reserves the right space while it loads."
                  initialSrc={plate?.src ?? ''}
                  initialWidth={plate?.width ?? 0}
                  initialHeight={plate?.height ?? 0}
                  maxBytes={maxBytes}
                />

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor={`plate${index}Title`}
                      className="field-label"
                    >
                      Title
                    </label>
                    <input
                      id={`plate${index}Title`}
                      name={`plate${index}Title`}
                      defaultValue={plate?.title ?? ''}
                      maxLength={80}
                      className="field"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`plate${index}Slug`}
                      className="field-label"
                    >
                      Links to
                    </label>
                    <select
                      id={`plate${index}Slug`}
                      name={`plate${index}Slug`}
                      defaultValue={plate?.productSlug ?? ''}
                      className="field"
                    >
                      <option value="">Nothing</option>
                      {pieces.map((piece) => (
                        <option key={piece.handle} value={piece.handle}>
                          {piece.title}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor={`plate${index}Caption`}
                    className="field-label"
                  >
                    Caption
                  </label>
                  <input
                    id={`plate${index}Caption`}
                    name={`plate${index}Caption`}
                    defaultValue={plate?.caption ?? ''}
                    maxLength={300}
                    className="field"
                  />
                </div>

                <div>
                  <label htmlFor={`plate${index}Alt`} className="field-label">
                    Photograph description
                  </label>
                  <input
                    id={`plate${index}Alt`}
                    name={`plate${index}Alt`}
                    defaultValue={plate?.alt ?? ''}
                    maxLength={320}
                    className="field"
                  />
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {/* ---- instagram ---------------------------------------------- */}
      <section className="space-y-6">
        <h2 className="eyebrow text-stone">Instagram strip</h2>
        <p className="text-[0.75rem] leading-relaxed text-stone">
          Six squares near the foot of the home page. Leave a link blank and
          the tile opens your profile instead. A link has to be an
          instagram.com address.
        </p>

        <ol className="space-y-4">
          {Array.from({ length: MAX_TILES }, (_, index) => {
            const tile = lookbook.instagram[index];
            return (
              <li
                key={index}
                className="space-y-3 border border-line/70 bg-porcelain p-4"
              >
                <ImageField
                  slot={`tile${index}`}
                  label={`Tile ${index + 1}`}
                  note="Square works best."
                  initialSrc={tile?.src ?? ''}
                  maxBytes={maxBytes}
                  ratio="1 / 1"
                />

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor={`tile${index}Alt`} className="field-label">
                      Description
                    </label>
                    <input
                      id={`tile${index}Alt`}
                      name={`tile${index}Alt`}
                      defaultValue={tile?.alt ?? ''}
                      maxLength={320}
                      className="field"
                    />
                  </div>
                  <div>
                    <label htmlFor={`tile${index}Href`} className="field-label">
                      Post link
                    </label>
                    <input
                      id={`tile${index}Href`}
                      name={`tile${index}Href`}
                      defaultValue={tile?.href ?? ''}
                      maxLength={255}
                      spellCheck={false}
                      placeholder="https://www.instagram.com/p/…"
                      className="field"
                    />
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="flex flex-wrap items-center gap-4 border-t border-line/70 pt-6">
        <SaveButton />
        {state.error && (
          <p role="alert" className="text-[0.8125rem] text-maroon">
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
