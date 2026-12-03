import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { JsonLd } from '@/components/seo/JsonLd';
import { PageHeader } from '@/components/ui/PageHeader';
import { Reveal } from '@/components/ui/Reveal';
import { breadcrumbJsonLd } from '@/lib/seo';
import { getSettings } from '@/lib/settings';

type Params = { slug: string };

/** Stable anchor for a heading, so the contents list can link to it. */
const headingId = (heading: string) =>
  heading
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export async function generateStaticParams(): Promise<Params[]> {
  const { policies } = await getSettings();
  return policies.map((policy) => ({ slug: policy.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { policies, brandName } = await getSettings();
  const policy = policies.find((item) => item.slug === slug);
  if (!policy) return {};

  return {
    title: policy.title,
    description: policy.summary,
    alternates: { canonical: `/policies/${policy.slug}` },
    openGraph: {
      title: `${policy.title} — ${brandName}`,
      description: policy.summary,
      url: `/policies/${policy.slug}`,
    },
  };
}

export default async function PolicyPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { slug } = await params;
  const { policies } = await getSettings();
  const policy = policies.find((item) => item.slug === slug);
  if (!policy) notFound();

  return (
    <>
      <PageHeader
        eyebrow="Customer care"
        title={policy.title}
        lede={policy.summary}
        crumbs={[{ name: policy.title, path: `/policies/${policy.slug}` }]}
        updated={`Last updated ${policy.updated}`}
        compact
      />

      <article className="shell py-14">
        <div className="lg:grid lg:grid-cols-[1fr_15rem] lg:items-start lg:gap-16">
        <div className="max-w-[68ch] lg:order-1">
          <div className="space-y-12">
            {policy.blocks.map((block, index) => (
              <Reveal key={`${block.heading}-${index}`} delay={Math.min(index, 4) * 60}>
                <span
                  aria-hidden="true"
                  className="block h-px w-10 bg-sienna"
                />
                <h2
                  id={headingId(block.heading)}
                  className="font-display mt-5 scroll-mt-28 text-[1.5rem]"
                >
                  {block.heading}
                </h2>
                {/* Paragraphs first, then bullets. A section may now
                    have both, which the old either/or shape could
                    not express - and an empty list simply renders
                    nothing. */}
                {block.body.length > 0 && (
                  <div className="mt-4 space-y-4 text-[1.0625rem] leading-relaxed text-graphite">
                    {block.body.map((paragraph, i) => (
                      <p key={i}>{paragraph}</p>
                    ))}
                  </div>
                )}
                {block.list.length > 0 && (
                  <ul className="mt-4 space-y-2.5 text-[1.0625rem] leading-relaxed text-graphite">
                    {block.list.map((item, i) => (
                      <li key={i} className="flex gap-3">
                        <span
                          aria-hidden="true"
                          className="mt-[0.8rem] h-px w-3 shrink-0 bg-sienna"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Reveal>
            ))}
          </div>

          <div className="mt-16 border-t border-line/70 pt-8">
            <p className="text-[0.875rem] leading-relaxed text-graphite">
              Anything here that does not answer your question?{' '}
              <Link href="/contact" className="link-quiet">
                Get in touch
              </Link>{' '}
              and we will sort it out.
            </p>
          </div>
        </div>

        {/* Contents, desktop only. A policy is the one page people
            arrive at with a specific question, so give them the list
            of answers rather than a scroll. */}
        <nav
          aria-label="On this page"
          className="hidden lg:order-2 lg:block lg:sticky lg:top-24"
        >
          <p className="eyebrow text-stone">On this page</p>
          <ul className="mt-5 space-y-3">
            {policy.blocks.map((block) => (
              <li key={block.heading}>
                <a
                  href={`#${headingId(block.heading)}`}
                  className="link-quiet text-[0.8125rem] leading-snug text-graphite"
                >
                  {block.heading}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        </div>
      </article>

      <JsonLd
        data={breadcrumbJsonLd([
          { name: policy.title, path: `/policies/${policy.slug}` },
        ])}
      />
    </>
  );
}
