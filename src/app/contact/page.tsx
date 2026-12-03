import type { Metadata } from 'next';

import { ContactForm } from '@/components/contact/ContactForm';
import { Accordion } from '@/components/product/Accordion';
import { JsonLd } from '@/components/seo/JsonLd';
import {
  InstagramIcon,
  MailIcon,
  PinIcon,
  WhatsAppIcon,
} from '@/components/ui/Icons';
import { ArchFrame } from '@/components/ui/ArchFrame';
import { PageHeader } from '@/components/ui/PageHeader';
import { Reveal } from '@/components/ui/Reveal';
import { Section } from '@/components/ui/Section';
import { site } from '@/config/site';
import { breadcrumbJsonLd } from '@/lib/seo';
import { getSettings } from '@/lib/settings';
import { generalEnquiryLink } from '@/lib/whatsapp';

export async function generateMetadata(): Promise<Metadata> {
  const { contact, brandName } = await getSettings();

  return {
    title: contact.eyebrow,
    description: contact.metaDescription,
    alternates: { canonical: '/contact' },
    openGraph: {
      title: `${contact.eyebrow} — ${brandName}`,
      description: contact.metaDescription,
      url: '/contact',
    },
  };
}

export default async function ContactPage() {
  const { contact } = await getSettings();

  return (
    <>
      <PageHeader
        compact
        eyebrow={contact.eyebrow}
        title={contact.title}
        accent={contact.titleAccent}
        lede={contact.lede}
        crumbs={[{ name: contact.eyebrow, path: '/contact' }]}
      />

      {/* Channels */}
      <section className="shell pt-14">
        <ul className="grid gap-px overflow-hidden border border-line/70 bg-line/70 sm:grid-cols-2 lg:grid-cols-4">
          <Reveal as="li" className="bg-porcelain transition-colors duration-500 hover:bg-sienna-tint">
            <a
              href={generalEnquiryLink()}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex h-full flex-col justify-between gap-6 p-7"
            >
              <WhatsAppIcon className="h-5 w-5 text-sienna" />
              <span>
                <span className="eyebrow block text-stone">WhatsApp</span>
                <span className="mt-2 block text-[0.9375rem] transition-colors duration-500 group-hover:text-sienna">
                  {site.whatsapp.display}
                </span>
                <span className="mt-1 block text-[0.8125rem] text-stone">
                  {contact.whatsappNote}
                </span>
              </span>
            </a>
          </Reveal>

          <Reveal as="li" delay={70} className="bg-porcelain transition-colors duration-500 hover:bg-sienna-tint">
            <a
              href={site.instagram.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex h-full flex-col justify-between gap-6 p-7"
            >
              <InstagramIcon className="h-5 w-5 text-sienna" />
              <span>
                <span className="eyebrow block text-stone">Instagram</span>
                <span className="mt-2 block text-[0.9375rem] transition-colors duration-500 group-hover:text-sienna">
                  @{site.instagram.handle}
                </span>
                <span className="mt-1 block text-[0.8125rem] text-stone">
                  {contact.instagramNote}
                </span>
              </span>
            </a>
          </Reveal>

          <Reveal as="li" delay={140} className="bg-porcelain transition-colors duration-500 hover:bg-sienna-tint">
            <a
              href={`mailto:${site.email}`}
              className="group flex h-full flex-col justify-between gap-6 p-7"
            >
              <MailIcon className="h-5 w-5 text-sienna" />
              <span>
                <span className="eyebrow block text-stone">Email</span>
                <span className="mt-2 block break-all text-[0.9375rem] transition-colors duration-500 group-hover:text-sienna">
                  {site.email}
                </span>
                <span className="mt-1 block text-[0.8125rem] text-stone">
                  {contact.emailNote}
                </span>
              </span>
            </a>
          </Reveal>

          <Reveal as="li" delay={210} className="bg-porcelain transition-colors duration-500 hover:bg-sienna-tint">
              {/* A link, like the other three. All four already share
                  bg-porcelain, so the tint was never the difference -
                  this one was a <div>, so it alone had no hover, and a
                  card that does not respond reads as a different kind
                  of card. Built from site.location so the pin follows
                  the address rather than drifting from it. */}
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  site.location,
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex h-full flex-col justify-between gap-6 p-7"
              >
              <PinIcon className="h-5 w-5 text-sienna" />
              <span>
                <span className="eyebrow block text-stone">Studio</span>
                <span className="mt-2 block text-[0.9375rem]">
                  {site.location}
                </span>
                <span className="mt-1 block text-[0.8125rem] text-stone">
                  {contact.studioNote}
                </span>
              </span>
              </a>
          </Reveal>
        </ul>
      </section>

      {/* Form + image */}
      <section className="shell py-14 lg:py-14">
        <div className="grid gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:gap-20">
          <Reveal>
            <h2 className="display-sm font-display">{contact.formHeading}</h2>
            <p className="mt-3 max-w-md text-[0.875rem] leading-relaxed text-stone">
              {contact.formNote}
            </p>
            <div className="mt-10">
              <ContactForm />
            </div>
          </Reveal>

          <Reveal delay={120} className="hidden lg:block">
            <ArchFrame
              src={contact.studioImageSrc}
              alt={contact.studioImageAlt}
              ratio="4 / 5"
              sizes="40vw"
            />
          </Reveal>
        </div>
      </section>

      {/* FAQ - the footer links straight here, so it needs an anchor
          that clears the sticky header.

          A band of its own, with the heading and the column centred.
          It used to be a max-w-3xl column inside the same run of
          ivory as the form, starting 60px below it - so it read as a
          fourth thing inside the form's section rather than as the
          next part of the page, and its left edge landed in the
          middle of the form's first column instead of lining up with
          anything. A tint and the normal section padding are what
          every other band on the site uses to say "new subject". */}
      <Section tone="light" as="div" className="border-t border-line/70 bg-bone/40">
        <section id="faq" className="shell scroll-mt-28 py-14 lg:py-20">
          <div className="mx-auto max-w-[760px]">
            <Reveal className="text-center">
              <p className="eyebrow text-sienna">{contact.faqEyebrow}</p>
              <h2 className="display-sm font-display mt-4">
                {contact.faqTitle}
              </h2>
            </Reveal>

            <div className="mt-10 border-t border-line/70">
              {contact.faqs.map((faq, index) => (
                <Accordion
                  key={`${faq.question}-${index}`}
                  title={faq.question}
                  plain
                >
                  <p>{faq.answer}</p>
                </Accordion>
              ))}
            </div>
          </div>
        </section>
      </Section>

      <JsonLd
        data={breadcrumbJsonLd([{ name: contact.eyebrow, path: '/contact' }])}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: contact.faqs.map((faq) => ({
            '@type': 'Question',
            name: faq.question,
            acceptedAnswer: { '@type': 'Answer', text: faq.answer },
          })),
        }}
      />
    </>
  );
}
