'use client';

import Link from 'next/link';
import { useState } from 'react';

import { Drawer } from '@/components/ui/Drawer';
import { MeasureDiagram } from '@/components/ui/MeasureDiagram';
import { SizeTable } from '@/components/ui/SizeTable';
import { HOW_TO_MEASURE, SIZE_ROWS } from '@/data/sizing';

/* ==================================================================
 *  SizeGuideDrawer
 *  ------------------------------------------------------------------
 *  The size guide, beside the product rather than instead of it.
 *
 *  "Size guide" was a link to /size-guide, which is the one question a
 *  shopper asks in the middle of choosing - and answering it by taking
 *  them off the page cost them the size they had already picked and
 *  the scroll position they were at. The page stays, because it is a
 *  real page that search engines index and people link to; this is the
 *  same content without leaving.
 *
 *  Same numbers as the page: both read src/data/sizing.ts, so a
 *  corrected measurement cannot be corrected in only one of them.
 * ================================================================== */

export function SizeGuideDrawer() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="link-quiet inline-flex min-h-11 items-center text-[0.8125rem] text-stone transition-colors duration-300 hover:text-ink"
      >
        Size guide
      </button>

      <Drawer open={open} onClose={() => setOpen(false)} title="Size guide">
        <p className="text-[0.875rem] leading-relaxed text-graphite">
          Body measurements in inches, not garment measurements &mdash; the
          ease is already built into each piece.
        </p>

        <div className="mt-6">
          <SizeTable rows={SIZE_ROWS} />
        </div>

        <h3 className="font-display mt-10 text-[1.25rem]">How to measure</h3>

        <div className="mt-5 flex gap-6">
          <ul className="min-w-0 flex-1 space-y-5">
            {HOW_TO_MEASURE.map((item, index) => (
              <li key={item.title} className="flex gap-4">
                <span className="font-display shrink-0 text-[1.5rem] italic leading-none text-sienna">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span>
                  <span className="block text-[0.9375rem]">{item.title}</span>
                  <span className="mt-1 block text-[0.875rem] leading-relaxed text-stone">
                    {item.body}
                  </span>
                </span>
              </li>
            ))}
          </ul>

          {/* Beside the list here, under it on the page. The drawer is
              one narrow column either way, and the numbers on the
              drawing are the same 01-03 the list is counting. */}
          <MeasureDiagram className="hidden h-auto w-[8.5rem] shrink-0 sm:block" />
        </div>

        <MeasureDiagram className="mx-auto mt-8 h-auto w-full max-w-[12rem] sm:hidden" />

        <p className="mt-10 border-t border-line/70 pt-6 text-[0.875rem] leading-relaxed text-graphite">
          Between sizes, or want it cut to your measurements?{' '}
          <Link href="/size-guide" className="link-quiet text-sienna">
            The full guide
          </Link>{' '}
          has what to do.
        </p>
      </Drawer>
    </>
  );
}
