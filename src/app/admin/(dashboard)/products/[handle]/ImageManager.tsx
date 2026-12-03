'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';

import {
  deleteProductImage,
  moveProductImage,
  updateProductImage,
  uploadProductImages,
} from '../image-actions';

export type ManagedImage = {
  id: number;
  path: string;
  alt: string;
  position: number;
  isPlaceholder: boolean;
};

/** One photograph's journey, so a batch reports per file. */
type Progress = {
  name: string;
  size: number;
  /** A blob: URL for the chosen file, shown before it is sent. */
  preview: string;
  state: 'waiting' | 'sending' | 'done' | 'failed';
  error?: string;
};

const mb = (bytes: number) => (bytes / 1024 / 1024).toFixed(1);

/**
 * What each place in the running order actually does.
 *
 * Not decoration: position decides what a customer sees first and
 * what gets pulled into a WhatsApp or Instagram preview when the page
 * is shared. Saying so beside each photograph is the difference
 * between an order someone chose and one they ended up with.
 */
function roleOf(index: number, total: number): { label: string; note: string } {
  if (index === 0) {
    return {
      label: 'Shop grid',
      note: 'Also the first image on the piece’s page, and the picture shown when the page is shared.',
    };
  }
  if (index === 1) {
    return {
      label: 'On hover',
      note: 'Replaces the grid image when someone hovers the card.',
    };
  }
  return {
    label: `Gallery ${index + 1} of ${total}`,
    note: 'Shown on the piece’s page, in this order.',
  };
}

export function ImageManager({
  handle,
  images,
  maxBytes,
}: {
  handle: string;
  images: ManagedImage[];
  /** From MAX_UPLOAD_BYTES, passed down rather than duplicated here:
   *  src/lib/uploads.ts is server-only and cannot be imported. */
  maxBytes: number;
}) {
  const [queue, setQueue] = useState<Progress[]>([]);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement>(null);
  const labelRef = useRef<HTMLInputElement>(null);

  /* A blob: URL holds the file in memory until it is released, so
   * every one made here is revoked when it is replaced or when the
   * component goes. Picking forty photographs and changing your mind
   * should not cost forty files' worth of memory. */
  useEffect(() => {
    return () => {
      for (const item of queue) URL.revokeObjectURL(item.preview);
    };
  }, [queue]);

  function choose() {
    const files = fileRef.current?.files
      ? Array.from(fileRef.current.files)
      : [];

    setQueue((current) => {
      for (const item of current) URL.revokeObjectURL(item.preview);
      return files.map((file) => ({
        name: file.name,
        size: file.size,
        preview: URL.createObjectURL(file),
        state: 'waiting' as const,
      }));
    });
    setNotice(null);
  }

  const mark = (index: number, patch: Partial<Progress>) =>
    setQueue((current) =>
      current.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );

  /* Photographs go up ONE PER REQUEST rather than all in one.
   *
   * A server action's whole body is capped, so sending ten together
   * means the cap is a budget for the batch - eight good photos fail
   * because of the two beside them, and the framework rejects the
   * request before any code of ours can say which. One per request
   * makes the limit a per-photo one, lets each file report its own
   * outcome, and means a failure on the seventh does not lose the six
   * already stored. Next dispatches actions one at a time per client
   * anyway, so this is the order they would go in regardless. */
  async function upload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const input = fileRef.current;
    const files = input?.files ? Array.from(input.files) : [];
    if (files.length === 0) return;

    const label = labelRef.current?.value ?? '';

    setNotice(null);
    setSending(true);

    let stored = 0;

    for (const [index, file] of files.entries()) {
      /* Checked here as well as on the server, only so the message
       * names the file and arrives without waiting for 25MB to cross
       * the wire first. The server still refuses it either way. */
      if (file.size > maxBytes) {
        mark(index, {
          state: 'failed',
          error: `${mb(file.size)} MB — the limit is ${mb(maxBytes)} MB per photograph.`,
        });
        continue;
      }

      mark(index, { state: 'sending' });

      const data = new FormData();
      data.set('handle', handle);
      data.set('label', label);
      data.set('images', file);

      try {
        const result = await uploadProductImages({}, data);
        if (result.error) {
          mark(index, { state: 'failed', error: result.error });
        } else {
          stored += 1;
          mark(index, { state: 'done' });
        }
      } catch {
        mark(index, {
          state: 'failed',
          error: 'That did not reach the server. Check the connection and try again.',
        });
      }
    }

    setSending(false);
    if (stored > 0) {
      setNotice(`${stored} photograph${stored === 1 ? '' : 's'} added.`);
      if (input) input.value = '';
    }
  }

  return (
    <section>
      <h2 className="eyebrow text-stone">Photographs</h2>
      <p className="mt-2 text-[0.75rem] leading-relaxed text-stone">
        Shoot or crop them 3:4 portrait. Upload at whatever size they came
        off the camera or phone &mdash; each one is resized and re-encoded
        here, so what gets stored is small however big it arrived.
      </p>

      {/* ---- upload ---- */}
      <form
        onSubmit={upload}
        className="mt-5 space-y-4 border border-line/70 bg-porcelain p-5"
      >
        <div>
          <label htmlFor="images" className="field-label">
            Choose images
          </label>
          <input
            ref={fileRef}
            id="images"
            name="images"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif,image/tiff"
            multiple
            required
            disabled={sending}
            onChange={choose}
            className="w-full text-[0.8125rem] file:mr-4 file:border file:border-ink file:bg-transparent file:px-4 file:py-2 file:text-[0.75rem] file:uppercase file:tracking-[0.18em]"
          />
          <p className="mt-1 text-[0.6875rem] leading-relaxed text-stone">
            Up to {mb(maxBytes)} MB each, and as many as you like &mdash; they
            go up one at a time. Ten photographs per piece.
          </p>
        </div>

        {/* Chosen, not yet sent. Cropped to 3:4 so what is on screen is
            the shape the shop grid will actually show, rather than the
            whole frame straight off a phone. */}
        {queue.length > 0 && (
          <div>
            <p className="field-label">
              Chosen {sending ? '— uploading' : '— not uploaded yet'}
            </p>
            <ul className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {queue.map((item, index) => (
                <li key={`${item.name}-${index}`}>
                  <div className="media relative aspect-[3/4] w-full bg-bone">
                    {/* A blob: URL of a file the browser already holds,
                        so next/image has nothing to optimise here. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.preview}
                      alt=""
                      className={`h-full w-full object-cover transition-opacity duration-300 ${
                        item.state === 'failed' ? 'opacity-30' : ''
                      }`}
                    />
                  </div>
                  <p className="mt-1.5 truncate text-[0.6875rem] text-graphite">
                    {item.name}
                  </p>
                  <p
                    className={`text-[0.6875rem] ${
                      item.state === 'failed'
                        ? 'text-maroon'
                        : item.state === 'done'
                          ? 'text-sienna'
                          : 'text-stone'
                    }`}
                  >
                    {item.state === 'waiting' && `${mb(item.size)} MB`}
                    {item.state === 'sending' && 'uploading…'}
                    {item.state === 'done' && 'added'}
                    {item.state === 'failed' && 'failed'}
                  </p>
                  {item.error && (
                    <p className="text-[0.6875rem] leading-snug text-maroon">
                      {item.error}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div>
          <label htmlFor="label" className="field-label">
            Label for these images
          </label>
          <input
            ref={labelRef}
            id="label"
            name="label"
            maxLength={320}
            disabled={sending}
            className="field"
            placeholder="Bone linen wrap dress, photographed front on"
          />
          <p className="mt-1 text-[0.6875rem] leading-relaxed text-stone">
            Describe the garment. This is what a blind customer hears and what
            Google reads &mdash; it is the difference between ranking and not.
            Left blank, the product name is used.
          </p>
        </div>

        {notice && (
          <p role="status" className="text-[0.8125rem] text-sienna">
            {notice}
          </p>
        )}

        <button type="submit" disabled={sending} className="btn btn-solid">
          {sending ? 'Uploading…' : 'Upload'}
        </button>
      </form>

      {/* ---- existing, in the order the shop uses ---- */}
      {images.length > 0 && (
        <>
          <p className="mt-8 text-[0.75rem] leading-relaxed text-stone">
            This is the running order. The first photograph is the one on the
            shop grid and the one that shows when the page is shared, so it
            is the one worth choosing deliberately.
          </p>

          <ol className="mt-4 space-y-3">
            {images.map((image, index) => {
              const role = roleOf(index, images.length);
              return (
                <li
                  key={image.id}
                  className="flex flex-wrap items-start gap-4 border border-line/70 bg-porcelain p-4"
                >
                  <div className="media relative aspect-[3/4] w-24 shrink-0">
                    <Image
                      src={image.path}
                      alt=""
                      fill
                      sizes="96px"
                      className="object-cover"
                    />
                  </div>

                  <div className="min-w-0 flex-1 space-y-3">
                    <div className="flex flex-wrap items-baseline gap-x-3">
                      <span
                        className={`eyebrow ${
                          index === 0 ? 'text-sienna' : 'text-stone'
                        }`}
                      >
                        {role.label}
                      </span>
                      <span className="text-[0.6875rem] text-stone">
                        {role.note}
                      </span>
                    </div>

                    <form
                      action={updateProductImage}
                      className="flex flex-wrap items-end gap-3"
                    >
                      <input type="hidden" name="handle" value={handle} />
                      <input type="hidden" name="imageId" value={image.id} />

                      <div className="min-w-0 flex-1">
                        <label
                          htmlFor={`alt-${image.id}`}
                          className="field-label"
                        >
                          Description
                        </label>
                        <input
                          id={`alt-${image.id}`}
                          name="label"
                          defaultValue={image.alt}
                          maxLength={320}
                          className="field"
                        />
                      </div>

                      <button
                        type="submit"
                        className="eyebrow link-quiet min-h-11 text-stone"
                      >
                        Save
                      </button>
                    </form>

                    <div className="flex flex-wrap items-center gap-4">
                      {/* Buttons rather than a number box. The old
                          field let two photographs claim the same
                          place and made inserting one a renumbering
                          job; these rewrite the whole order each
                          time, so it cannot drift. */}
                      <form action={moveProductImage}>
                        <input type="hidden" name="handle" value={handle} />
                        <input type="hidden" name="imageId" value={image.id} />
                        <input type="hidden" name="direction" value="up" />
                        <button
                          type="submit"
                          disabled={index === 0}
                          className="eyebrow link-quiet min-h-11 text-stone disabled:opacity-30"
                        >
                          <span aria-hidden="true">↑</span> Move up
                          <span className="sr-only">
                            {' '}
                            &mdash; move this photograph to place {index}
                          </span>
                        </button>
                      </form>

                      <form action={moveProductImage}>
                        <input type="hidden" name="handle" value={handle} />
                        <input type="hidden" name="imageId" value={image.id} />
                        <input type="hidden" name="direction" value="down" />
                        <button
                          type="submit"
                          disabled={index === images.length - 1}
                          className="eyebrow link-quiet min-h-11 text-stone disabled:opacity-30"
                        >
                          <span aria-hidden="true">↓</span> Move down
                          <span className="sr-only">
                            {' '}
                            &mdash; move this photograph to place {index + 2}
                          </span>
                        </button>
                      </form>

                      <form action={deleteProductImage} className="ml-auto">
                        <input type="hidden" name="handle" value={handle} />
                        <input type="hidden" name="imageId" value={image.id} />
                        <button
                          type="submit"
                          className="eyebrow link-quiet min-h-11 text-maroon"
                        >
                          {image.isPlaceholder ? 'Detach' : 'Delete'}
                        </button>
                      </form>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </section>
  );
}
