'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';

import type { HomeContent } from '@/lib/settings';

import { ImageField } from '../_shared/ImageField';
import { saveHomeContent, type HomeState } from './actions';

function SaveButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="btn btn-solid">
      {pending ? 'Saving…' : 'Save the home page'}
    </button>
  );
}

export function HomeForm({
  home,
  maxBytes,
}: {
  home: HomeContent;
  maxBytes: number;
}) {
  const [state, formAction] = useActionState<HomeState, FormData>(
    saveHomeContent,
    {},
  );

  return (
    <form action={formAction} className="mt-10 max-w-[48rem] space-y-10">
      {/* ---- the hero ---------------------------------------------- */}
      <section className="space-y-6">
        <h2 className="eyebrow text-stone">The hero</h2>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="heroEyebrow" className="field-label">
              Small line above
            </label>
            <input
              id="heroEyebrow"
              name="heroEyebrow"
              defaultValue={home.heroEyebrow}
              maxLength={60}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="heroEdgeLabel" className="field-label">
              Edge label
            </label>
            <input
              id="heroEdgeLabel"
              name="heroEdgeLabel"
              defaultValue={home.heroEdgeLabel}
              maxLength={80}
              className="field"
            />
            <p className="mt-1.5 text-[0.75rem] text-stone">
              Turned sideways at the far left. Only on very wide screens.
            </p>
          </div>
        </div>

        <fieldset className="space-y-4">
          <legend className="field-label">Headline</legend>
          <p className="text-[0.75rem] text-stone">
            Two lines, each ending in an italic word. They are separate
            boxes because each line has to stay on its own line &mdash; that
            is what stops the headline breaking badly on a laptop.
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="heroLineOne" className="field-label">
                First line
              </label>
              <input
                id="heroLineOne"
                name="heroLineOne"
                defaultValue={home.heroLineOne}
                maxLength={40}
                className="field"
              />
            </div>
            <div>
              <label htmlFor="heroLineOneAccent" className="field-label">
                ending in italic
              </label>
              <input
                id="heroLineOneAccent"
                name="heroLineOneAccent"
                defaultValue={home.heroLineOneAccent}
                maxLength={40}
                className="field"
              />
            </div>
            <div>
              <label htmlFor="heroLineTwo" className="field-label">
                Second line
              </label>
              <input
                id="heroLineTwo"
                name="heroLineTwo"
                defaultValue={home.heroLineTwo}
                maxLength={40}
                className="field"
              />
            </div>
            <div>
              <label htmlFor="heroLineTwoAccent" className="field-label">
                ending in italic
              </label>
              <input
                id="heroLineTwoAccent"
                name="heroLineTwoAccent"
                defaultValue={home.heroLineTwoAccent}
                maxLength={40}
                className="field"
              />
            </div>
          </div>
        </fieldset>

        <div>
          <label htmlFor="heroLede" className="field-label">
            Sentence under the headline
          </label>
          <textarea
            id="heroLede"
            name="heroLede"
            rows={2}
            defaultValue={home.heroLede}
            maxLength={400}
            className="field"
          />
        </div>

        <ImageField
          slot="heroImage"
          label="Hero photograph"
          note="Inside the arch. Shoot it 4:5 portrait. Upload at any size — it is resized here."
          initialSrc={home.heroImageSrc}
          maxBytes={maxBytes}
          ratio="4 / 5"
        />

        <div>
          <label htmlFor="heroImageAlt" className="field-label">
            Photograph description
          </label>
          <input
            id="heroImageAlt"
            name="heroImageAlt"
            defaultValue={home.heroImageAlt}
            maxLength={320}
            className="field"
          />
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="heroLookNumber" className="field-label">
              Look number
            </label>
            <input
              id="heroLookNumber"
              name="heroLookNumber"
              defaultValue={home.heroLookNumber}
              maxLength={20}
              className="field"
            />
            <p className="mt-1.5 text-[0.75rem] text-stone">
              The small italic note above the arch.
            </p>
          </div>
          <div>
            <label htmlFor="heroSealText" className="field-label">
              Seal wording
            </label>
            <input
              id="heroSealText"
              name="heroSealText"
              defaultValue={home.heroSealText}
              maxLength={120}
              className="field"
            />
            <p className="mt-1.5 text-[0.75rem] text-stone">
              Runs around the turning disc. Separate the parts with
              &middot; &mdash; one is added at the end if you leave it off,
              so the text joins up as it turns.
            </p>
          </div>
        </div>

        <fieldset className="space-y-4">
          <legend className="field-label">Buttons</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="heroPrimaryLabel" className="field-label">
                Main button
              </label>
              <input
                id="heroPrimaryLabel"
                name="heroPrimaryLabel"
                defaultValue={home.heroPrimaryLabel}
                maxLength={40}
                className="field"
              />
            </div>
            <div>
              <label htmlFor="heroPrimaryHref" className="field-label">
                goes to
              </label>
              <input
                id="heroPrimaryHref"
                name="heroPrimaryHref"
                defaultValue={home.heroPrimaryHref}
                maxLength={255}
                spellCheck={false}
                className="field"
              />
            </div>
            <div>
              <label htmlFor="heroSecondaryLabel" className="field-label">
                Second link
              </label>
              <input
                id="heroSecondaryLabel"
                name="heroSecondaryLabel"
                defaultValue={home.heroSecondaryLabel}
                maxLength={40}
                className="field"
              />
            </div>
            <div>
              <label htmlFor="heroSecondaryHref" className="field-label">
                goes to
              </label>
              <input
                id="heroSecondaryHref"
                name="heroSecondaryHref"
                defaultValue={home.heroSecondaryHref}
                maxLength={255}
                spellCheck={false}
                className="field"
              />
            </div>
          </div>
          <p className="text-[0.75rem] text-stone">
            Links must be a path on this site, starting with a slash &mdash;
            /shop, /collections/occasion, /lookbook.
          </p>
        </fieldset>
      </section>

      {/* ---- story block -------------------------------------------- */}
      <section className="space-y-6">
        <h2 className="eyebrow text-stone">The story block</h2>
        <p className="text-[0.75rem] text-stone">
          Lower down the home page. A short version of the story page, with
          its own photograph.
        </p>

        <div className="grid gap-6 sm:grid-cols-3">
          <div>
            <label htmlFor="storyEyebrow" className="field-label">
              Small line
            </label>
            <input
              id="storyEyebrow"
              name="storyEyebrow"
              defaultValue={home.storyEyebrow}
              maxLength={60}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="storyTitle" className="field-label">
              Heading
            </label>
            <input
              id="storyTitle"
              name="storyTitle"
              defaultValue={home.storyTitle}
              maxLength={120}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="storyTitleAccent" className="field-label">
              Italic part
            </label>
            <input
              id="storyTitleAccent"
              name="storyTitleAccent"
              defaultValue={home.storyTitleAccent}
              maxLength={60}
              className="field"
            />
          </div>
        </div>

        <ImageField
          slot="storyImage"
          label="Story photograph"
          note="Inside an arch, beside the words. 4:5 portrait."
          initialSrc={home.storyImageSrc}
          maxBytes={maxBytes}
          ratio="4 / 5"
        />

        <div>
          <label htmlFor="storyImageAlt" className="field-label">
            Photograph description
          </label>
          <input
            id="storyImageAlt"
            name="storyImageAlt"
            defaultValue={home.storyImageAlt}
            maxLength={320}
            className="field"
          />
        </div>

        <div>
          <label htmlFor="storyParagraphs" className="field-label">
            Wording
          </label>
          <textarea
            id="storyParagraphs"
            name="storyParagraphs"
            rows={7}
            defaultValue={home.storyParagraphs.join('\n')}
            className="field"
          />
          <p className="mt-1.5 text-[0.75rem] text-stone">
            One paragraph per line.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="storyLinkLabel" className="field-label">
              Link
            </label>
            <input
              id="storyLinkLabel"
              name="storyLinkLabel"
              defaultValue={home.storyLinkLabel}
              maxLength={40}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="storyLinkHref" className="field-label">
              goes to
            </label>
            <input
              id="storyLinkHref"
              name="storyLinkHref"
              defaultValue={home.storyLinkHref}
              maxLength={255}
              spellCheck={false}
              className="field"
            />
          </div>
        </div>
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
