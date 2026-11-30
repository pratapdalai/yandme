import type { Metadata } from 'next';

import { JsonLd } from '@/components/seo/JsonLd';
import { WhatsAppIcon } from '@/components/ui/Icons';
import { PageHeader } from '@/components/ui/PageHeader';
import { Reveal } from '@/components/ui/Reveal';
import { site } from '@/config/site';
import { breadcrumbJsonLd } from '@/lib/seo';
import { generalEnquiryLink } from '@/lib/whatsapp';

export const metadata: Metadata = {
  title: 'Size guide',
  description:
    'Y & ME measurements in inches and centimetres, how to measure yourself, and what to do if you are between sizes.',
  alternates: { canonical: '/size-guide' },
};

const ROWS = [
  { size: 'XS', bust: '32', waist: '26', hip: '35' },
  { size: 'S', bust: '34', waist: '28', hip: '37' },
  { size: 'M', bust: '36', waist: '30', hip: '39' },
  { size: 'L', bust: '38', waist: '32', hip: '41' },
  { size: 'XL', bust: '40.5', waist: '34.5', hip: '43.5' },
  { size: 'XXL', bust: '43', waist: '37', hip: '46' },
];

const toCm = (inches: string) => (Number(inches) * 2.54).toFixed(0);

const HOW_TO = [
  {
    title: 'Bust',
    body: 'Around the fullest part, tape level all the way round, arms down.',
  },
  {
    title: 'Waist',
    body: 'The narrowest part of your torso, usually just above the navel. Do not pull the tape tight.',
  },
  {
    title: 'Hip',
    body: 'Around the fullest part of your hips and seat, roughly 20 cm below the waist.',
  },
];

export default function SizeGuidePage() {
  return (
    <>
      <PageHeader
        eyebrow="Fit"
        title="Size guide"
        lede="These are body measurements, not garment measurements - the ease is already built into each piece. Every product page tells you whether that style runs close or relaxed."
        crumbs={[{ name: 'Size guide', path: '/size-guide' }]}
      />

      <section className="shell pb-24">
        {/* Table */}
        <Reveal className="overflow-x-auto no-scrollbar">
          <table className="w-full min-w-[34rem] border-collapse text-left text-[0.875rem]">
            <caption className="sr-only">
              Y &amp; ME body measurements by size, in inches and centimetres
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
              {ROWS.map((row) => (
                <tr key={row.size} className="border-b border-line/70">
                  <th scope="row" className="py-4 pr-4 font-normal">
                    {row.size}
                  </th>
                  <td className="py-4 pr-4 text-graphite">
                    {row.bust}&Prime;{' '}
                    <span className="text-stone">/ {toCm(row.bust)} cm</span>
                  </td>
                  <td className="py-4 pr-4 text-graphite">
                    {row.waist}&Prime;{' '}
                    <span className="text-stone">/ {toCm(row.waist)} cm</span>
                  </td>
                  <td className="py-4 text-graphite">
                    {row.hip}&Prime;{' '}
                    <span className="text-stone">/ {toCm(row.hip)} cm</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Reveal>

        {/* How to measure */}
        <div className="mt-16 grid gap-10 lg:grid-cols-[1fr_1fr] lg:gap-20">
          <Reveal>
            <h2 className="display-sm font-display">How to measure</h2>
            <ul className="mt-8 space-y-7">
              {HOW_TO.map((item, index) => (
                <li key={item.title} className="flex gap-5">
                  <span className="eyebrow pt-1 text-sienna">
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
          </Reveal>

          <Reveal delay={100} className="border border-line/70 bg-bone/40 p-8">
            <h2 className="font-display text-[1.5rem]">
              Between two sizes? Just ask.
            </h2>
            <p className="mt-4 text-[0.875rem] leading-relaxed text-graphite">
              Send us your three measurements on WhatsApp and we will tell you
              which size to take for that particular piece - a wrap dress and a
              fitted column do not behave the same way.
            </p>
            <p className="mt-3 text-[0.875rem] leading-relaxed text-graphite">
              For made-to-order pieces we can cut to your measurements at no
              extra cost, including sleeve and hem lengths.
            </p>
            <a
              href={generalEnquiryLink('sizing')}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-whatsapp mt-8"
            >
              <WhatsAppIcon className="h-4 w-4" />
              Ask {site.name} about sizing
            </a>
          </Reveal>
        </div>
      </section>

      <JsonLd
        data={breadcrumbJsonLd([{ name: 'Size guide', path: '/size-guide' }])}
      />
    </>
  );
}
