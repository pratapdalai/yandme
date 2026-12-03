'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';

import type { ContactContent } from '@/lib/settings';

import { ImageField } from '../_shared/ImageField';
import { saveContactContent, type ContactState } from './actions';
import { MAX_FAQS } from './limits';

function SaveButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="btn btn-solid">
      {pending ? 'Saving…' : 'Save the contact page'}
    </button>
  );
}

export function ContactPageForm({
  contact,
  maxBytes,
}: {
  contact: ContactContent;
  maxBytes: number;
}) {
  const [state, formAction] = useActionState<ContactState, FormData>(
    saveContactContent,
    {},
  );

  return (
    <form action={formAction} className="mt-10 max-w-[48rem] space-y-10">
      {/* ---- the opening ------------------------------------------- */}
      <section className="space-y-6">
        <h2 className="eyebrow text-stone">The opening</h2>

        <div className="grid gap-6 sm:grid-cols-3">
          <div>
            <label htmlFor="eyebrow" className="field-label">
              Small line
            </label>
            <input
              id="eyebrow"
              name="eyebrow"
              defaultValue={contact.eyebrow}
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
              defaultValue={contact.title}
              maxLength={120}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="titleAccent" className="field-label">
              Italic part
            </label>
            <input
              id="titleAccent"
              name="titleAccent"
              defaultValue={contact.titleAccent}
              maxLength={60}
              className="field"
            />
          </div>
        </div>

        <div>
          <label htmlFor="lede" className="field-label">
            Introduction
          </label>
          <textarea
            id="lede"
            name="lede"
            rows={3}
            defaultValue={contact.lede}
            maxLength={400}
            className="field"
          />
        </div>
      </section>

      {/* ---- the four cards ---------------------------------------- */}
      <section className="space-y-6">
        <h2 className="eyebrow text-stone">The four cards</h2>
        <p className="text-[0.75rem] leading-relaxed text-stone">
          The WhatsApp number, Instagram handle, email address and studio
          location come from the main settings page &mdash; these are the
          small lines underneath each one.
        </p>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="whatsappNote" className="field-label">
              Under WhatsApp
            </label>
            <input
              id="whatsappNote"
              name="whatsappNote"
              defaultValue={contact.whatsappNote}
              maxLength={60}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="instagramNote" className="field-label">
              Under Instagram
            </label>
            <input
              id="instagramNote"
              name="instagramNote"
              defaultValue={contact.instagramNote}
              maxLength={60}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="emailNote" className="field-label">
              Under Email
            </label>
            <input
              id="emailNote"
              name="emailNote"
              defaultValue={contact.emailNote}
              maxLength={60}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="studioNote" className="field-label">
              Under Studio
            </label>
            <input
              id="studioNote"
              name="studioNote"
              defaultValue={contact.studioNote}
              maxLength={60}
              className="field"
            />
          </div>
        </div>
      </section>

      {/* ---- the form ---------------------------------------------- */}
      <section className="space-y-6">
        <h2 className="eyebrow text-stone">The message form</h2>

        <div>
          <label htmlFor="formHeading" className="field-label">
            Heading
          </label>
          <input
            id="formHeading"
            name="formHeading"
            defaultValue={contact.formHeading}
            maxLength={120}
            className="field"
          />
        </div>

        <div>
          <label htmlFor="formNote" className="field-label">
            Sentence underneath
          </label>
          <textarea
            id="formNote"
            name="formNote"
            rows={2}
            defaultValue={contact.formNote}
            maxLength={400}
            className="field"
          />
        </div>

        <ImageField
          slot="studioImage"
          label="Studio photograph"
          note="Beside the form, on desktop only. 4:5 portrait."
          initialSrc={contact.studioImageSrc}
          maxBytes={maxBytes}
          ratio="4 / 5"
        />

        <div>
          <label htmlFor="studioImageAlt" className="field-label">
            Photograph description
          </label>
          <input
            id="studioImageAlt"
            name="studioImageAlt"
            defaultValue={contact.studioImageAlt}
            maxLength={320}
            className="field"
          />
        </div>
      </section>

      {/* ---- faq ---------------------------------------------------- */}
      <section className="space-y-6">
        <h2 className="eyebrow text-stone">Questions</h2>
        <p className="text-[0.75rem] leading-relaxed text-stone">
          These are also published as structured data, which means Google
          can show a question and its answer directly under your search
          result. Worth writing as proper answers. A row needs both boxes
          filled to appear; empty both to remove it.
        </p>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="faqEyebrow" className="field-label">
              Small line
            </label>
            <input
              id="faqEyebrow"
              name="faqEyebrow"
              defaultValue={contact.faqEyebrow}
              maxLength={60}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="faqTitle" className="field-label">
              Heading
            </label>
            <input
              id="faqTitle"
              name="faqTitle"
              defaultValue={contact.faqTitle}
              maxLength={120}
              className="field"
            />
          </div>
        </div>

        <ol className="space-y-4">
          {Array.from({ length: MAX_FAQS }, (_, index) => {
            const faq = contact.faqs[index];
            return (
              <li
                key={index}
                className="space-y-3 border border-line/70 bg-porcelain p-4"
              >
                <div>
                  <label htmlFor={`faqQuestion${index}`} className="field-label">
                    Question {index + 1}
                  </label>
                  <input
                    id={`faqQuestion${index}`}
                    name={`faqQuestion${index}`}
                    defaultValue={faq?.question ?? ''}
                    maxLength={200}
                    className="field"
                  />
                </div>
                <div>
                  <label htmlFor={`faqAnswer${index}`} className="field-label">
                    Answer
                  </label>
                  <textarea
                    id={`faqAnswer${index}`}
                    name={`faqAnswer${index}`}
                    rows={3}
                    defaultValue={faq?.answer ?? ''}
                    maxLength={1200}
                    className="field"
                  />
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {/* ---- search listing ----------------------------------------- */}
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
            defaultValue={contact.metaDescription}
            maxLength={320}
            className="field"
          />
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
