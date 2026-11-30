'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';

import { WhatsAppIcon } from '@/components/ui/Icons';
import type { Product, Size } from '@/data/products';
import { formatPrice } from '@/lib/format';
import { productOrderLink, sizeHelpLink, whatsappLink } from '@/lib/whatsapp';
import { site } from '@/config/site';

export function ProductPurchase({ product }: { product: Product }) {
  const onlyOneSize = product.sizes.length === 1;
  const [size, setSize] = useState<Size | null>(
    onlyOneSize ? (product.sizes[0] as Size) : null,
  );
  const [needsSize, setNeedsSize] = useState(false);
  const sizeGroupRef = useRef<HTMLDivElement>(null);

  const restockLink = whatsappLink(
    `Hi ${site.name}! Is the ${product.name} (${product.sku}) coming back in stock?`,
  );

  /** Block the WhatsApp hand-off until a size is picked. */
  function guardSize(event: React.MouseEvent<HTMLAnchorElement>) {
    if (size) return;
    event.preventDefault();
    setNeedsSize(true);
    sizeGroupRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
    (
      sizeGroupRef.current?.querySelector('button') as HTMLButtonElement | null
    )?.focus();
  }

  return (
    <>
      {/* Sizes */}
      <div className="mt-8" ref={sizeGroupRef}>
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="eyebrow text-stone" id="size-label">
            Size
          </h2>
          <Link
            href="/size-guide"
            className="link-quiet text-[0.75rem] text-stone"
          >
            Size guide
          </Link>
        </div>

        <div
          className="mt-4 flex flex-wrap gap-2"
          role="group"
          aria-labelledby="size-label"
          aria-describedby={needsSize ? 'size-error' : undefined}
        >
          {product.sizes.map((option) => {
            const selected = option === size;
            return (
              <button
                key={option}
                type="button"
                onClick={() => {
                  setSize(option);
                  setNeedsSize(false);
                }}
                aria-pressed={selected}
                disabled={!product.inStock}
                className={`min-w-[3.25rem] border px-4 py-3 text-[0.8125rem] transition-colors duration-300 ease-[var(--ease-luxe)] disabled:cursor-not-allowed disabled:opacity-45 ${
                  selected
                    ? 'border-ink bg-ink text-porcelain'
                    : 'border-line text-graphite hover:border-ink'
                }`}
              >
                {option}
              </button>
            );
          })}
        </div>

        {needsSize && (
          <p
            id="size-error"
            role="alert"
            className="mt-3 text-[0.8125rem] text-[#b4432c]"
          >
            Please choose a size first.
          </p>
        )}
      </div>

      {/* Order */}
      <div className="mt-8 space-y-3">
        {product.inStock ? (
          <a
            href={productOrderLink(product, size)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={guardSize}
            className="btn btn-whatsapp w-full"
          >
            <WhatsAppIcon className="h-4 w-4" />
            Order on WhatsApp
          </a>
        ) : (
          <a
            href={restockLink}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-outline w-full"
          >
            <WhatsAppIcon className="h-4 w-4" />
            Ask about a restock
          </a>
        )}

        <a
          href={sizeHelpLink(product)}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-outline w-full"
        >
          Ask for styling or sizing help
        </a>

        <p className="pt-1 text-center text-[0.75rem] leading-relaxed text-stone">
          Tapping Order opens WhatsApp with this piece, its style code and your
          size already written out. We confirm availability and payment there.
        </p>
      </div>

      {/* Sticky order bar - phones only */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line/70 bg-porcelain/95 backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[0.8125rem]">{product.name}</p>
            <p className="text-[0.75rem] text-stone">
              {formatPrice(product.price)}
              {size ? ` · ${size}` : ''}
            </p>
          </div>
          {product.inStock ? (
            <a
              href={productOrderLink(product, size)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={guardSize}
              className="btn btn-whatsapp shrink-0 px-5"
            >
              <WhatsAppIcon className="h-4 w-4" />
              Order
            </a>
          ) : (
            <a
              href={restockLink}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline shrink-0 px-5"
            >
              Restock
            </a>
          )}
        </div>
      </div>
      {/* Spacer so the bar never covers the end of the page */}
      <div aria-hidden="true" className="h-20 lg:hidden" />
    </>
  );
}
