import type { Metadata } from 'next';
import Link from 'next/link';

import { PageHeader } from '@/components/ui/PageHeader';
import { Section } from '@/components/ui/Section';
import { getSettings } from '@/lib/settings';
import { site } from '@/config/site';

import { RequestForm } from './RequestForm';

export const metadata: Metadata = {
  title: 'Your data',
  description:
    'Ask to see, correct or delete the personal data You & Me holds about you, or raise a grievance.',
  alternates: { canonical: '/privacy-request' },
};

export default async function PrivacyRequestPage() {
  const settings = await getSettings();
  const officer = site.grievanceOfficer;
  const hasOfficer = Boolean(officer.name && officer.email);

  return (
    <>
      <PageHeader
        eyebrow="Your rights"
        title="Your"
        accent="data"
        lede="See what we hold, correct it, or ask us to delete it. This is the route the Digital Personal Data Protection Act gives you, and it is free."
        crumbs={[{ name: 'Your data', path: '/privacy-request' }]}
        compact
      />

      <Section tone="light" as="div">
        <div className="shell py-14">
          <div className="grid gap-14 lg:grid-cols-[1fr_20rem] lg:gap-20">
            <div className="max-w-[68ch]">
              <RequestForm email={settings.email} />
            </div>

            <aside className="lg:pt-2">
              <h2 className="eyebrow text-stone">What happens next</h2>
              <ol className="mt-5 space-y-5 text-[0.875rem] leading-relaxed text-graphite">
                <li>
                  <strong className="font-normal text-ink">
                    We check it is you.
                  </strong>{' '}
                  We match what you send against the contact details already
                  on your order, so nobody can ask us to delete someone
                  else&rsquo;s data.
                </li>
                <li>
                  <strong className="font-normal text-ink">We act.</strong>{' '}
                  Deletion removes your name, address, phone and email.
                </li>
                <li>
                  <strong className="font-normal text-ink">
                    Some records stay.
                  </strong>{' '}
                  Indian tax law requires us to keep invoices. Those keep the
                  amounts and the date, with your personal details removed.
                </li>
                <li>
                  <strong className="font-normal text-ink">
                    We write back.
                  </strong>{' '}
                  Within 30 days, and sooner if we can.
                </li>
              </ol>

              <h2 className="eyebrow mt-10 text-stone">Grievance officer</h2>
              {hasOfficer ? (
                <address className="mt-4 not-italic text-[0.875rem] leading-relaxed text-graphite">
                  {officer.name}
                  {officer.designation && (
                    <>
                      <br />
                      {officer.designation}
                    </>
                  )}
                  <br />
                  <a href={`mailto:${officer.email}`} className="link-quiet">
                    {officer.email}
                  </a>
                  {officer.phone && (
                    <>
                      <br />
                      {officer.phone}
                    </>
                  )}
                </address>
              ) : (
                <p className="mt-4 text-[0.875rem] leading-relaxed text-graphite">
                  Write to{' '}
                  <a
                    href={`mailto:${settings.email}`}
                    className="link-quiet"
                  >
                    {settings.email}
                  </a>{' '}
                  and it will reach the person who handles these.
                </p>
              )}

              <p className="mt-6 text-[0.8125rem] leading-relaxed text-stone">
                Not satisfied with our answer? You can complain to the Data
                Protection Board of India. Our{' '}
                <Link href="/policies/privacy" className="link-quiet">
                  privacy policy
                </Link>{' '}
                explains what we collect and why.
              </p>
            </aside>
          </div>
        </div>
      </Section>
    </>
  );
}
