'use client';

import Image from 'next/image';
import { useRef, useState } from 'react';

import {
  deleteProductImage,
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
  state: 'waiting' | 'sending' | 'done' | 'failed';
  error?: string;
};

const mb = (bytes: number) => (bytes / 1024 / 1024).toFixed(1);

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

  const mark = (index: number, patch: Partial<Progress>) =>
    setQueue((current) =>
      current.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );

  /* Photographs go up ONE PER REQUEST rather than all in one.
   *
   * A server action's whole body is capped, so sending ten photographs
   * together means the cap is a budget for the batch - eight good
   * photos fail because of the two beside them, and the framework
   * rejects the request before any code of ours can say which. One per
   * request makes the limit a per-photo one, lets each file report its
   * own outcome, and means a failure on the seventh does not lose the
   * six already stored. Next dispatches actions one at a time per
   * client anyway, so this is the order they would go in regardless. */
  async function upload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const input = fileRef.current;
    const files = input?.files ? Array.from(input.files) : [];
    if (files.length === 0) return;

    const label = labelRef.current?.value ?? '';

    setNotice(null);
    setSending(true);
    setQueue(
      files.map((file) => ({
        name: file.name,
        size: file.size,
        state: 'waiting' as const,
      })),
    );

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
      setNotice(
        `${stored} photograph${stored === 1 ? '' : 's'} added.`,
      );
      if (input) input.value = '';
    }
  }

  return (
    <section>
      <h2 className="eyebrow text-stone">Photographs</h2>
      <p className="mt-2 text-[0.75rem] leading-relaxed text-stone">
        Shoot or crop them 3:4 portrait. The first image is what shows on the
        shop grid; the second is what appears when someone hovers it. Upload
        them at whatever size they came off the camera or phone &mdash; each
        one is resized and re-encoded here, so what gets stored is small
        however big it arrived.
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
            className="w-full text-[0.8125rem] file:mr-4 file:border file:border-ink file:bg-transparent file:px-4 file:py-2 file:text-[0.75rem] file:uppercase file:tracking-[0.18em]"
          />
          <p className="mt-1 text-[0.6875rem] leading-relaxed text-stone">
            Up to {mb(maxBytes)} MB each, and as many as you like &mdash; they
            go up one at a time. Ten photographs per piece.
          </p>
        </div>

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

        {queue.length > 0 && (
          <ul className="space-y-1.5 border-t border-line/70 pt-4">
            {queue.map((item, index) => (
              <li
                key={`${item.name}-${index}`}
                className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-[0.75rem]"
              >
                <span className="min-w-0 flex-1 truncate text-graphite">
                  {item.name}
                </span>
                <span className="text-stone">{mb(item.size)} MB</span>
                <span
                  className={
                    item.state === 'failed'
                      ? 'text-maroon'
                      : item.state === 'done'
                        ? 'text-sienna'
                        : 'text-stone'
                  }
                >
                  {item.state === 'waiting' && 'waiting'}
                  {item.state === 'sending' && 'uploading…'}
                  {item.state === 'done' && 'added'}
                  {item.state === 'failed' && 'failed'}
                </span>
                {item.error && (
                  <span className="w-full text-[0.6875rem] text-maroon">
                    {item.error}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}

        {notice && (
          <p role="status" className="text-[0.8125rem] text-sienna">
            {notice}
          </p>
        )}

        <button type="submit" disabled={sending} className="btn btn-solid">
          {sending ? 'Uploading…' : 'Upload'}
        </button>
      </form>

      {/* ---- existing ---- */}
      {images.length > 0 && (
        <ul className="mt-6 space-y-3">
          {images.map((image, index) => (
            <li
              key={image.id}
              className="flex flex-wrap items-start gap-4 border border-line/70 bg-porcelain p-4"
            >
              <div className="media relative aspect-[3/4] w-16 shrink-0">
                <Image
                  src={image.path}
                  alt=""
                  fill
                  sizes="64px"
                  className="object-cover"
                />
              </div>

              <form
                action={updateProductImage}
                className="flex min-w-0 flex-1 flex-wrap items-end gap-3"
              >
                <input type="hidden" name="handle" value={handle} />
                <input type="hidden" name="imageId" value={image.id} />

                <div className="min-w-0 flex-1">
                  <label htmlFor={`alt-${image.id}`} className="field-label">
                    Label {index === 0 && '(grid image)'}
                    {index === 1 && '(hover image)'}
                  </label>
                  <input
                    id={`alt-${image.id}`}
                    name="label"
                    defaultValue={image.alt}
                    maxLength={320}
                    className="field"
                  />
                </div>

                <div className="w-20">
                  <label htmlFor={`pos-${image.id}`} className="field-label">
                    Order
                  </label>
                  <input
                    id={`pos-${image.id}`}
                    name="position"
                    inputMode="numeric"
                    defaultValue={image.position}
                    className="field"
                  />
                </div>

                <button type="submit" className="eyebrow link-quiet pb-3 text-stone">
                  Save
                </button>
              </form>

              <form action={deleteProductImage} className="pb-3">
                <input type="hidden" name="handle" value={handle} />
                <input type="hidden" name="imageId" value={image.id} />
                <button type="submit" className="eyebrow link-quiet text-maroon">
                  {image.isPlaceholder ? 'Detach' : 'Delete'}
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
