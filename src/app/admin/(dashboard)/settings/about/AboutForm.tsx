'use client';

import Image from 'next/image';
import { useActionState, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';

import type { AboutContent } from '@/lib/settings';

import {
  saveAboutContent,
  uploadAboutImage,
  type AboutState,
} from './actions';
import { MAX_MILESTONES, MAX_PRINCIPLES } from './limits';

function SaveButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="btn btn-solid">
      {pending ? 'Saving…' : 'Save the story page'}
    </button>
  );
}

/**
 * One photograph: what is there now, and a way to replace it.
 *
 * The upload is its own request, separate from saving the page, so a
 * large photograph never has to travel alongside every word on the
 * page - and a failed upload does not lose the text being edited
 * beside it. The path it returns sits in a field until the page is
 * saved, which is also what makes it possible to change your mind.
 */
function ImageField({
  slot,
  label,
  note,
  initialSrc,
  maxBytes,
}: {
  slot: string;
  label: string;
  note: string;
  initialSrc: string;
  maxBytes: number;
}) {
  const [src, setSrc] = useState(initialSrc);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function replace() {
    const file = fileRef.current?.files?.[0];
    if (!file) return;

    if (file.size > maxBytes) {
      setError(
        `${(file.size / 1024 / 1024).toFixed(1)} MB — the limit is ${(
          maxBytes /
          1024 /
          1024
        ).toFixed(1)} MB.`,
      );
      return;
    }

    setError(null);
    setBusy(true);
    const data = new FormData();
    data.set('slot', slot);
    data.set('image', file);

    try {
      const result = await uploadAboutImage({}, data);
      if (result.error) setError(result.error);
      else if (result.url) {
        setSrc(result.url);
        if (fileRef.current) fileRef.current.value = '';
      }
    } catch {
      setError('That did not reach the server. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-start gap-5 border border-line/70 bg-porcelain p-4">
      <div className="media relative aspect-[3/4] w-20 shrink-0 bg-bone">
        {src && (
          <Image src={src} alt="" fill sizes="80px" className="object-cover" />
        )}
      </div>

      <div className="min-w-0 flex-1 space-y-2">
        <p className="field-label">{label}</p>
        <p className="text-[0.6875rem] leading-relaxed text-stone">{note}</p>

        {/* The path the page will actually use. Visible rather than
            hidden so a photograph already in /images can be typed in
            and it is obvious what is about to be saved. */}
        <input
          name={`${slot}Src`}
          value={src}
          onChange={(event) => setSrc(event.target.value)}
          maxLength={255}
          spellCheck={false}
          className="field text-[0.75rem]"
        />

        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif,image/tiff"
            disabled={busy}
            aria-label={`Choose a new ${label.toLowerCase()}`}
            className="min-w-0 flex-1 text-[0.75rem] file:mr-3 file:border file:border-ink file:bg-transparent file:px-3 file:py-1.5 file:text-[0.6875rem] file:uppercase file:tracking-[0.18em]"
          />
          <button
            type="button"
            onClick={replace}
            disabled={busy}
            className="eyebrow link-quiet min-h-11 text-stone"
          >
            {busy ? 'Uploading…' : 'Upload'}
          </button>
        </div>

        {error && (
          <p role="alert" className="text-[0.75rem] text-maroon">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

export function AboutForm({
  about,
  maxBytes,
}: {
  about: AboutContent;
  maxBytes: number;
}) {
  const [state, formAction] = useActionState<AboutState, FormData>(
    saveAboutContent,
    {},
  );

  return (
    <form action={formAction} className="mt-10 max-w-[48rem] space-y-10">
      {/* ---- the opening ------------------------------------------- */}
      <section className="space-y-6">
        <h2 className="eyebrow text-stone">The opening</h2>

        <div className="grid gap-6 sm:grid-cols-[1fr_2fr]">
          <div>
            <label htmlFor="eyebrow" className="field-label">
              Small line above
            </label>
            <input
              id="eyebrow"
              name="eyebrow"
              defaultValue={about.eyebrow}
              maxLength={60}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="title" className="field-label">
              Heading
            </label>
            <input
              id="title"
              name="title"
              defaultValue={about.title}
              required
              maxLength={120}
              className="field"
            />
          </div>
        </div>

        <div>
          <label htmlFor="titleAccent" className="field-label">
            Heading, italic part
          </label>
          <input
            id="titleAccent"
            name="titleAccent"
            defaultValue={about.titleAccent}
            maxLength={60}
            className="field sm:w-80"
          />
          <p className="mt-1.5 text-[0.75rem] text-stone">
            Set in italic after the heading. &ldquo;{about.title}{' '}
            <em>{about.titleAccent}</em>&rdquo;
          </p>
        </div>

        <div>
          <label htmlFor="lede" className="field-label">
            Introduction
          </label>
          <textarea
            id="lede"
            name="lede"
            rows={2}
            defaultValue={about.lede}
            maxLength={400}
            className="field"
          />
        </div>

        <ImageField
          slot="portrait"
          label="Portrait"
          note="The tall photograph beside the opening words. Shoot it 3:4 portrait. Upload at any size — it is resized here."
          initialSrc={about.portraitSrc}
          maxBytes={maxBytes}
        />

        <div>
          <label htmlFor="portraitAlt" className="field-label">
            Portrait description
          </label>
          <input
            id="portraitAlt"
            name="portraitAlt"
            defaultValue={about.portraitAlt}
            maxLength={320}
            className="field"
          />
          <p className="mt-1.5 text-[0.75rem] text-stone">
            What a blind visitor hears, and what Google reads.
          </p>
        </div>

        <div>
          <label htmlFor="quote" className="field-label">
            Pull quote
          </label>
          <textarea
            id="quote"
            name="quote"
            rows={2}
            defaultValue={about.quote}
            maxLength={300}
            className="field"
          />
        </div>

        <div>
          <label htmlFor="paragraphs" className="field-label">
            The story
          </label>
          <textarea
            id="paragraphs"
            name="paragraphs"
            rows={10}
            defaultValue={about.paragraphs.join('\n')}
            className="field"
          />
          <p className="mt-1.5 text-[0.75rem] text-stone">
            One paragraph per line. Press Enter to start a new one.
          </p>
        </div>
      </section>

      {/* ---- principles -------------------------------------------- */}
      <section className="space-y-6">
        <h2 className="eyebrow text-stone">How you work</h2>

        <div className="grid gap-6 sm:grid-cols-3">
          <div>
            <label htmlFor="principlesEyebrow" className="field-label">
              Small line
            </label>
            <input
              id="principlesEyebrow"
              name="principlesEyebrow"
              defaultValue={about.principlesEyebrow}
              maxLength={60}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="principlesTitle" className="field-label">
              Heading
            </label>
            <input
              id="principlesTitle"
              name="principlesTitle"
              defaultValue={about.principlesTitle}
              maxLength={120}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="principlesAccent" className="field-label">
              Italic part
            </label>
            <input
              id="principlesAccent"
              name="principlesAccent"
              defaultValue={about.principlesAccent}
              maxLength={60}
              className="field"
            />
          </div>
        </div>

        <p className="text-[0.75rem] text-stone">
          Numbered 01, 02, 03 on the page, in this order. Leave a heading
          blank to drop that one.
        </p>

        <ol className="space-y-4">
          {Array.from({ length: MAX_PRINCIPLES }, (_, index) => {
            const current = about.principles[index];
            return (
              <li
                key={index}
                className="space-y-3 border border-line/70 bg-porcelain p-4"
              >
                <div>
                  <label
                    htmlFor={`principleTitle${index}`}
                    className="field-label"
                  >
                    {String(index + 1).padStart(2, '0')} — heading
                  </label>
                  <input
                    id={`principleTitle${index}`}
                    name={`principleTitle${index}`}
                    defaultValue={current?.title ?? ''}
                    maxLength={80}
                    className="field"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`principleBody${index}`}
                    className="field-label"
                  >
                    Wording
                  </label>
                  <textarea
                    id={`principleBody${index}`}
                    name={`principleBody${index}`}
                    rows={3}
                    defaultValue={current?.body ?? ''}
                    maxLength={400}
                    className="field"
                  />
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {/* ---- the wide photograph ----------------------------------- */}
      <section className="space-y-6">
        <h2 className="eyebrow text-stone">The wide photograph</h2>

        <ImageField
          slot="detail"
          label="Detail"
          note="The full-width band between the principles and the history. Landscape works best — it is cropped to the width of the screen."
          initialSrc={about.detailSrc}
          maxBytes={maxBytes}
        />

        <div>
          <label htmlFor="detailAlt" className="field-label">
            Photograph description
          </label>
          <input
            id="detailAlt"
            name="detailAlt"
            defaultValue={about.detailAlt}
            maxLength={320}
            className="field"
          />
        </div>
      </section>

      {/* ---- history ----------------------------------------------- */}
      <section className="space-y-6">
        <h2 className="eyebrow text-stone">History</h2>

        <div className="grid gap-6 sm:grid-cols-3">
          <div>
            <label htmlFor="timelineEyebrow" className="field-label">
              Small line
            </label>
            <input
              id="timelineEyebrow"
              name="timelineEyebrow"
              defaultValue={about.timelineEyebrow}
              maxLength={60}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="timelineTitle" className="field-label">
              Heading
            </label>
            <input
              id="timelineTitle"
              name="timelineTitle"
              defaultValue={about.timelineTitle}
              maxLength={120}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="timelineAccent" className="field-label">
              Italic part
            </label>
            <input
              id="timelineAccent"
              name="timelineAccent"
              defaultValue={about.timelineAccent}
              maxLength={60}
              className="field"
            />
          </div>
        </div>

        <p className="text-[0.75rem] text-stone">
          Shown in this order, alternating left and right of a line. Leave
          both boxes of a row blank to drop it.
        </p>

        <ol className="space-y-3">
          {Array.from({ length: MAX_MILESTONES }, (_, index) => {
            const current = about.timeline[index];
            return (
              <li
                key={index}
                className="flex flex-wrap gap-3 border border-line/70 bg-porcelain p-4"
              >
                <div className="w-28 shrink-0">
                  <label
                    htmlFor={`milestoneYear${index}`}
                    className="field-label"
                  >
                    When
                  </label>
                  <input
                    id={`milestoneYear${index}`}
                    name={`milestoneYear${index}`}
                    defaultValue={current?.year ?? ''}
                    maxLength={20}
                    className="field"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <label
                    htmlFor={`milestoneText${index}`}
                    className="field-label"
                  >
                    What happened
                  </label>
                  <input
                    id={`milestoneText${index}`}
                    name={`milestoneText${index}`}
                    defaultValue={current?.text ?? ''}
                    maxLength={300}
                    className="field"
                  />
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {/* ---- search listing ---------------------------------------- */}
      <section className="space-y-6">
        <h2 className="eyebrow text-stone">Search listing</h2>

        <div>
          <label htmlFor="metaDescription" className="field-label">
            Description
          </label>
          <textarea
            id="metaDescription"
            name="metaDescription"
            rows={3}
            defaultValue={about.metaDescription}
            maxLength={320}
            className="field"
          />
          <p className="mt-1.5 text-[0.75rem] text-stone">
            The sentence under the link on Google, and the preview when the
            page is shared. Around 150 characters reads best.
          </p>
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
