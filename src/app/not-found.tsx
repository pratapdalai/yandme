import type { Metadata } from 'next';
import Link from 'next/link';

import { ArrowRightIcon } from '@/components/ui/Icons';
import { DiamondDivider } from '@/components/ui/Ornament';
import { Section } from '@/components/ui/Section';
import { getCategories } from '@/db/queries/catalogue';

export const metadata: Metadata = {
  title: 'Page not found — You & Me',
};

export default async function NotFound() {
  const categories = await getCategories();

  return (
    <Section tone="dark" className="flex min-h-[78svh] items-center">
      <div className="shell flex w-full flex-col items-center py-20 text-center">
        <p className="eyebrow surface-accent">404</p>

        <h1 className="display-xl font-display mt-6 max-w-3xl">
          This piece has <em className="surface-accent italic">moved on.</em>
        </h1>

        <p className="surface-muted mt-6 max-w-md text-[0.9375rem] leading-relaxed">
          The link may be out of date, or the piece may have sold out.
          Everything we currently have is one tap away.
        </p>

        <DiamondDivider className="surface-accent mt-10" />

        <div className="mt-10 flex flex-col gap-3 sm:flex-row">
          <Link href="/shop" className="btn-primary tap">
            Shop the collection
            <ArrowRightIcon className="btn-arrow h-3.5 w-3.5" />
          </Link>
          <Link href="/contact" className="text-link tap self-center">
            Ask us what happened
          </Link>
        </div>

        <ul className="mt-16 flex flex-wrap items-center justify-center gap-2.5">
          {categories.map((category) => (
            <li key={category.id}>
              <Link
                href={`/collections/${category.id}`}
                className="eyebrow surface-line surface-muted inline-flex min-h-11 items-center border px-4 text-[0.8125rem] transition-colors duration-300 hover:border-current hover:[color:var(--surface-accent)]"
              >
                {category.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}
