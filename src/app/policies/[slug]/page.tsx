import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { JsonLd } from '@/components/seo/JsonLd';
import { PageHeader } from '@/components/ui/PageHeader';
import { Reveal } from '@/components/ui/Reveal';
import { site } from '@/config/site';
import { getPolicy, policies } from '@/data/policies';
import { breadcrumbJsonLd } from '@/lib/seo';

type Params = { slug: string };

export function generateStaticParams(): Params[] {
  return policies.map((policy) => ({ slug: policy.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const policy = getPolicy(slug);
  if (!policy) return {};

  return {
    title: policy.title,
    description: policy.summary,
    alternates: { canonical: `/policies/${policy.slug}` },
    openGraph: {
      title: `${policy.title} — ${site.name}`,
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
  const policy = getPolicy(slug);
  if (!policy) notFound();

  return (
    <>
      <PageHeader
        eyebrow="Customer care"
        title={policy.title}
        lede={policy.summary}
        crumbs={[{ name: policy.title, path: `/policies/${policy.slug}` }]}
      />

      <article className="shell pb-24">
        <div className="max-w-2xl">
          <p className="eyebrow text-stone">Last updated {policy.updated}</p>

          <div className="mt-10 space-y-12">
            {policy.blocks.map((block, index) => (
              <Reveal key={block.heading} delay={Math.min(index, 4) * 60}>
                <h2 className="font-display text-[1.5rem]">{block.heading}</h2>
                {'body' in block ? (
                  <div className="mt-4 space-y-4 text-[0.9375rem] leading-relaxed text-graphite">
                    {block.body.map((paragraph) => (
                      <p key={paragraph}>{paragraph}</p>
                    ))}
                  </div>
                ) : (
                  <ul className="mt-4 space-y-2.5 text-[0.9375rem] leading-relaxed text-graphite">
                    {block.list.map((item) => (
                      <li key={item} className="flex gap-3">
                        <span
                          aria-hidden="true"
                          className="mt-[0.7rem] h-px w-3 shrink-0 bg-line"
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
      </article>

      <JsonLd
        data={breadcrumbJsonLd([
          { name: policy.title, path: `/policies/${policy.slug}` },
        ])}
      />
    </>
  );
}
