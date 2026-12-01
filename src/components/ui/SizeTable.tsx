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

  return (
    <div>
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
        <table className="w-full min-w-[30rem] border-collapse text-left text-[0.875rem]">
          <caption className="sr-only">
            Y &amp; ME body measurements by size, in{' '}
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
                className={`border-b border-line/70 ${
                  index % 2 === 1 ? 'bg-bone/50' : ''
                }`}
              >
                <th
                  scope="row"
                  className="font-display py-4 pr-4 text-[1.0625rem] font-normal"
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

      <p className="mt-4 text-[0.8125rem] leading-relaxed text-stone">
        Body measurements, not garment measurements &mdash; the ease is
        already built into each piece.
      </p>
    </div>
  );
}
