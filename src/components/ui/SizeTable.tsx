'use client';

import { useState } from 'react';

/* ==================================================================
 *  SizeTable
 *  ------------------------------------------------------------------
 *  Body measurements with an inch / centimetre toggle.
 *
 *  Inches render on the server, so the full table is in the HTML for
 *  search engines, for print and for anyone whose JavaScript has not
 *  arrived - the toggle is an enhancement, not the way the numbers
 *  get onto the page.
 *
 *  Inches are the source values because that is how the patterns are
 *  cut. Centimetres are rounded for readability, so converting back
 *  will not always land on the original figure.
 * ================================================================== */

export type SizeRow = {
  size: string;
  bust: string;
  waist: string;
  hip: string;
};

const toCm = (inches: string) => (Number(inches) * 2.54).toFixed(0);

export function SizeTable({ rows }: { rows: SizeRow[] }) {
  const [unit, setUnit] = useState<'in' | 'cm'>('in');

  const value = (inches: string) =>
    unit === 'in' ? `${inches}″` : `${toCm(inches)} cm`;

  /* Capped at 720px and left-aligned with the page text.
   *
   * Four columns of two-digit numbers stretched across a 1320px shell
   * put the Size column and the Hip column so far apart that reading
   * across a row needed a finger on the screen. The Inches/Cm toggle
   * sits at the right edge of the TABLE rather than the page, which is
   * only true once the table has an edge of its own. */
  return (
      <div className="max-w-[720px]">
      <div className="flex items-center justify-between gap-4">
        <h2 className="display-sm font-display">Measurements</h2>

        <div
          role="group"
          aria-label="Measurement units"
          className="inline-flex border border-line"
        >
          {(['in', 'cm'] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setUnit(option)}
              aria-pressed={unit === option}
              className={`eyebrow inline-flex min-h-11 items-center px-4 text-[0.8125rem] transition-colors duration-300 ${
                unit === option
                  ? 'bg-ink text-porcelain'
                  : 'text-stone hover:text-ink'
              }`}
            >
              {option === 'in' ? 'Inches' : 'Cm'}
            </button>
          ))}
        </div>
      </div>

      <div className="no-scrollbar mt-6 overflow-x-auto">
          <table
            /* table-fixed makes the four columns equal. Without it the
               browser sizes them by content, so Size got a sliver and
               Hip got whatever was left. */
            className="w-full min-w-[30rem] table-fixed border-collapse text-left text-[0.875rem]"
          >
          <caption className="sr-only">
            You &amp; Me body measurements by size, in{' '}
            {unit === 'in' ? 'inches' : 'centimetres'}
          </caption>
          <thead>
            <tr className="border-y border-line">
              <th scope="col" className="eyebrow py-4 pr-4 text-stone">
                Size
              </th>
              <th scope="col" className="eyebrow py-4 pr-4 text-stone">
                Bust
              </th>
              <th scope="col" className="eyebrow py-4 pr-4 text-stone">
                Waist
              </th>
              <th scope="col" className="eyebrow py-4 text-stone">
                Hip
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr
                key={row.size}
                  /* Zebra stripes out, hover in. Alternating fills
                     made the table look like a spreadsheet, and they
                     fight the row you are actually pointing at. */
                  className="border-b border-line/70 transition-colors duration-200 hover:bg-sienna-tint/60"
              >
                <th
                  scope="row"
                  /* The size is what someone is looking FOR in this
                     table - the three numbers beside it are what they
                     read once they have found the row. It was the
                     same weight and a lighter green than the figures
                     it labels. 12.4:1 on porcelain. */
                  className="font-display py-4 pr-4 text-[1.0625rem] font-semibold text-emerald-deep"
                >
                  {row.size}
                </th>
                <td className="py-4 pr-4 tabular-nums text-graphite">
                  {value(row.bust)}
                </td>
                <td className="py-4 pr-4 tabular-nums text-graphite">
                  {value(row.waist)}
                </td>
                <td className="py-4 tabular-nums text-graphite">
                  {value(row.hip)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

        {/* The sentence that was here repeated the page lede word for
            word - "body measurements, not garment measurements, the ease
            is already built in" appears in the masthead above. Said
            twice on one short page it reads as a page that has not been
            read back. */}
    </div>
  );
}
