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
import { generalEnquiryLink } from '@/lib/whatsapp';

export const metadata: Metadata = {
  title: 'Contact',
  description: `Talk to ${site.name} on WhatsApp, Instagram or email. Sizing, custom pieces, existing orders and wholesale — we reply within one working day.`,
  alternates: { canonical: '/contact' },
  openGraph: {
    title: `Contact — ${site.name}`,
    description:
      'WhatsApp, Instagram or email. We reply within one working day.',
    url: '/contact',
  },
};

const FAQS = [
  {
    q: 'How do I actually order?',
    a: 'Tap "Order on WhatsApp" on any piece. It opens a chat with the name, style code, size and price already written out. We confirm availability, take payment there, and send you a tracking link once it ships.',
  },
  {
    q: 'What if I am between sizes?',
    a: 'Message us with your bust, waist and hip measurements and we will tell you which size to take — or cut it to your measurements if the piece is made to order.',
  },
  {
    q: 'Do you ship outside India?',
    a: 'Yes, but it is quoted per order because rates vary a lot. Send us your city and we will come back with a price and a timeline.',
  },
  {
    q: 'Can you make something custom?',
    a: 'Often, yes — a different length, a sleeve change, or an existing style in another fabric from our library. Ask us and we will tell you what is possible and what it costs.',
  },
];

export default function ContactPage() {
  return (
    <>
      <PageHeader
        compact
        eyebrow="Contact"
        title="Talk to"
        accent="us"
        lede="WhatsApp is fastest — it is where we take orders, advise on sizing and send fabric photographs. Email and the form below work just as well."
        crumbs={[{ name: 'Contact', path: '/contact' }]}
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
                  Usually within an hour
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
                  New pieces first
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
                  Within one working day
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
                  Visits by appointment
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
            <h2 className="display-sm font-display">Send us a message</h2>
            <p className="mt-3 max-w-md text-[0.875rem] leading-relaxed text-stone">
              Tell us what you are after and we will come back with options,
              sizing and a timeline.
            </p>
            <div className="mt-10">
              <ContactForm />
            </div>
          </Reveal>

          <Reveal delay={120} className="hidden lg:block">
            <ArchFrame
              src="/images/editorial/contact-studio.png"
              alt="The You & Me studio, with rails of finished pieces"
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
              <p className="eyebrow text-sienna">Before you ask</p>
              <h2 className="display-sm font-display mt-4">
                The questions we get most
              </h2>
            </Reveal>

            <div className="mt-10 border-t border-line/70">
              {FAQS.map((faq) => (
                <Accordion key={faq.q} title={faq.q} plain>
                  <p>{faq.a}</p>
                </Accordion>
              ))}
            </div>
          </div>
        </section>
      </Section>

      <JsonLd data={breadcrumbJsonLd([{ name: 'Contact', path: '/contact' }])} />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: FAQS.map((faq) => ({
            '@type': 'Question',
            name: faq.q,
            acceptedAnswer: { '@type': 'Answer', text: faq.a },
          })),
        }}
      />
    </>
  );
}
