'use client';

import Image from 'next/image';
import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';

import {
  deleteProductImage,
  updateProductImage,
  uploadProductImages,
  type ImageActionState,
} from '../image-actions';

export type ManagedImage = {
  id: number;
  path: string;
  alt: string;
  position: number;
  isPlaceholder: boolean;
};

function UploadButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="btn btn-solid">
      {pending ? 'Uploading…' : 'Upload'}
    </button>
  );
}

export function ImageManager({
  handle,
  images,
}: {
  handle: string;
  images: ManagedImage[];
}) {
  const [state, action] = useActionState<ImageActionState, FormData>(
    uploadProductImages,
    {},
  );

  return (
    <section>
      <h2 className="eyebrow text-stone">Photographs</h2>
      <p className="mt-2 text-[0.75rem] leading-relaxed text-stone">
        Shoot or crop them 3:4 portrait. The first image is what shows on the
        shop grid; the second is what appears when someone hovers it. Large
        files are resized and re-encoded automatically.
      </p>

      {/* ---- upload ---- */}
      <form action={action} className="mt-5 space-y-4 border border-line/70 bg-porcelain p-5">
        <input type="hidden" name="handle" value={handle} />

        <div>
          <label htmlFor="images" className="field-label">
            Choose images
          </label>
          <input
            id="images"
            name="images"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            multiple
            required
            className="w-full text-[0.8125rem] file:mr-4 file:border file:border-ink file:bg-transparent file:px-4 file:py-2 file:text-[0.75rem] file:uppercase file:tracking-[0.18em]"
          />
        </div>

        <div>
          <label htmlFor="label" className="field-label">
            Label for these images
          </label>
          <input
            id="label"
            name="label"
            maxLength={320}
            className="field"
            placeholder="Bone linen wrap dress, photographed front on"
          />
          <p className="mt-1 text-[0.6875rem] leading-relaxed text-stone">
            Describe the garment. This is what a blind customer hears and what
            Google reads &mdash; it is the difference between ranking and not.
            Left blank, the product name is used.
          </p>
        </div>

        {state.error && (
          <p role="alert" className="text-[0.8125rem] text-[#b4432c]">
            {state.error}
          </p>
        )}
        {state.ok && (
          <p role="status" className="text-[0.8125rem] text-sienna">
            {state.ok}
          </p>
        )}

        <UploadButton />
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
                  <label
                    htmlFor={`alt-${image.id}`}
                    className="field-label"
                  >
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
                <button type="submit" className="eyebrow link-quiet text-[#b4432c]">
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
