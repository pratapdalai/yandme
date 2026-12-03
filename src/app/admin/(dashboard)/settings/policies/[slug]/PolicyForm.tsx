'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';

import type { PolicyContent } from '@/lib/settings';

import { savePolicy, type PolicyState } from '../actions';
import { MAX_BLOCKS } from '../limits';

function SaveButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="btn btn-solid">
      {pending ? 'Saving…' : 'Save this policy'}
    </button>
  );
}

export function PolicyForm({ policy }: { policy: PolicyContent }) {
  const [state, formAction] = useActionState<PolicyState, FormData>(
    savePolicy,
    {},
  );

  return (
    <form action={formAction} className="mt-10 max-w-[48rem] space-y-10">
      {/* The page being edited. Checked against the known slugs on the
          server, so this is routing rather than a decision. */}
      <input type="hidden" name="slug" value={policy.slug} />

      <section className="space-y-6">
        <h2 className="eyebrow text-stone">The page</h2>

        <div>
          <label htmlFor="title" className="field-label">
            Title
          </label>
          <input
            id="title"
            name="title"
            defaultValue={policy.title}
            required
            maxLength={160}
            className="field"
          />
        </div>

        <div>
          <label htmlFor="summary" className="field-label">
            Summary
          </label>
          <textarea
            id="summary"
            name="summary"
            rows={2}
            defaultValue={policy.summary}
            maxLength={400}
            className="field"
          />
          <p className="mt-1.5 text-[0.75rem] text-stone">
            Shown under the title, and as the description on Google.
          </p>
        </div>

        <div>
          <label htmlFor="updated" className="field-label">
            Last updated
          </label>
          <input
            id="updated"
            name="updated"
            defaultValue={policy.updated}
            maxLength={60}
            className="field sm:w-64"
          />
          <p className="mt-1.5 text-[0.75rem] text-stone">
            Free text &mdash; &ldquo;November 2025&rdquo; is fine. Change it
            whenever you change the wording; a customer disputing an order
            will look at this date.
          </p>
        </div>
      </section>

      <section className="space-y-6">
        <h2 className="eyebrow text-stone">Sections</h2>
        <p className="text-[0.75rem] leading-relaxed text-stone">
          Shown in this order, and listed down the side of the page so
          someone can jump to one. A section needs a heading to appear
          &mdash; clear the heading to remove it. Paragraphs come first,
          then bullets; you can use either or both.
        </p>

        <ol className="space-y-5">
          {Array.from({ length: MAX_BLOCKS }, (_, index) => {
            const block = policy.blocks[index];
            return (
              <li
                key={index}
                className="space-y-3 border border-line/70 bg-porcelain p-4"
              >
                <div>
                  <label
                    htmlFor={`blockHeading${index}`}
                    className="field-label"
                  >
                    Section {index + 1} &mdash; heading
                  </label>
                  <input
                    id={`blockHeading${index}`}
                    name={`blockHeading${index}`}
                    defaultValue={block?.heading ?? ''}
                    maxLength={160}
                    className="field"
                  />
                </div>

                <div>
                  <label htmlFor={`blockBody${index}`} className="field-label">
                    Paragraphs
                  </label>
                  <textarea
                    id={`blockBody${index}`}
                    name={`blockBody${index}`}
                    rows={4}
                    defaultValue={block?.body.join('\n') ?? ''}
                    className="field"
                  />
                  <p className="mt-1 text-[0.6875rem] text-stone">
                    One paragraph per line.
                  </p>
                </div>

                <div>
                  <label htmlFor={`blockList${index}`} className="field-label">
                    Bullets
                  </label>
                  <textarea
                    id={`blockList${index}`}
                    name={`blockList${index}`}
                    rows={3}
                    defaultValue={block?.list.join('\n') ?? ''}
                    className="field"
                  />
                  <p className="mt-1 text-[0.6875rem] text-stone">
                    One per line. Leave empty for a section of plain
                    paragraphs.
                  </p>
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
