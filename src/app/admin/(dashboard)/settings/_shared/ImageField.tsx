'use client';

import Image from 'next/image';
import { useRef, useState } from 'react';

import { IMAGE_PATH_NOTE, isAllowedImagePath } from '@/lib/editable-paths';

import { uploadSettingsImage } from './image-actions';

/**
 * One photograph on an editable page: what is there now, and a way to
 * replace it.
 *
 * The path field is visible rather than hidden, deliberately. It makes
 * it obvious what is about to be saved, and it lets a photograph
 * already shipped with the site be typed in without uploading a copy
 * of a file that is already there.
 */
export function ImageField({
  slot,
  label,
  note,
  initialSrc,
  maxBytes,
  /** 3/4 for a portrait, 16/9 for a band. Only affects the preview. */
  ratio = '3 / 4',
  initialWidth,
  initialHeight,
}: {
  slot: string;
  label: string;
  note: string;
  initialSrc: string;
  maxBytes: number;
  ratio?: string;
  /* Supplied where the page reserves the image's box to keep layout
   * shift at zero. The fields are hidden and rewritten on upload, so
   * the numbers always describe the file that is actually there. */
  initialWidth?: number;
  initialHeight?: number;
}) {
  const [src, setSrc] = useState(initialSrc);
  const [size, setSize] = useState({
    width: initialWidth ?? 0,
    height: initialHeight ?? 0,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const valid = isAllowedImagePath(src);

  async function replace() {
    const file = fileRef.current?.files?.[0];
    if (!file) {
      setError('Choose an image first.');
      return;
    }

    /* Checked here only so the message names the file and arrives
     * without 25MB crossing the wire first. The server refuses it
     * either way. */
    if (file.size > maxBytes) {
      setError(
        `${(file.size / 1024 / 1024).toFixed(1)} MB — the limit is ${(
          maxBytes /
          1024 /
          1024
        ).toFixed(0)} MB.`,
      );
      return;
    }

    setError(null);
    setBusy(true);

    const data = new FormData();
    data.set('slot', slot);
    data.set('image', file);

    try {
      const result = await uploadSettingsImage({}, data);
      if (result.error) setError(result.error);
      else if (result.url) {
        setSrc(result.url);
        if (result.width && result.height) {
          setSize({ width: result.width, height: result.height });
        }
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
      <div
        className="media relative w-20 shrink-0 bg-bone"
        style={{ aspectRatio: ratio }}
      >
        {src && valid && (
          <Image src={src} alt="" fill sizes="80px" className="object-cover" />
        )}
      </div>

      <div className="min-w-0 flex-1 space-y-2">
        <p className="field-label">{label}</p>
        <p className="text-[0.6875rem] leading-relaxed text-stone">{note}</p>

        <input
          name={`${slot}Src`}
          value={src}
          onChange={(event) => setSrc(event.target.value)}
          maxLength={255}
          spellCheck={false}
          aria-invalid={!valid}
          aria-label={`${label} image path`}
          className="field text-[0.75rem]"
        />

        {initialWidth !== undefined && (
          <>
            <input type="hidden" name={`${slot}Width`} value={size.width} />
            <input type="hidden" name={`${slot}Height`} value={size.height} />
          </>
        )}

        {!valid && (
          <p role="alert" className="text-[0.75rem] text-maroon">
            {IMAGE_PATH_NOTE}
          </p>
        )}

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
