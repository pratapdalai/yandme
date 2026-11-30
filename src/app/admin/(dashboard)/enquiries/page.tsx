import { desc } from 'drizzle-orm';

import { db } from '@/db/client';
import { enquiries, newsletterSubscribers } from '@/db/schema';
import { setEnquiryStatus } from './actions';

export const metadata = { title: 'Enquiries' };

/** Stored UTC, read by someone in India. */
const IST = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
});

export default async function AdminEnquiries() {
  const [rows, subscribers] = await Promise.all([
    db.select().from(enquiries).orderBy(desc(enquiries.createdAt)).limit(200),
    db
      .select()
      .from(newsletterSubscribers)
      .orderBy(desc(newsletterSubscribers.createdAt))
      .limit(50),
  ]);

  return (
    <div>
      <h1 className="font-display text-[2rem]">Enquiries</h1>
      <p className="mt-1 text-[0.8125rem] text-stone">
        Everything sent through the contact form. Times are IST.
      </p>

      {rows.length === 0 ? (
        <p className="mt-8 border border-line/70 bg-porcelain p-8 text-center text-[0.875rem] text-stone">
          Nothing yet.
        </p>
      ) : (
        <ul className="mt-8 space-y-4">
          {rows.map((row) => (
            <li
              key={row.id}
              className={`border p-5 ${
                row.status === 'new'
                  ? 'border-sienna/40 bg-porcelain'
                  : 'border-line/70 bg-porcelain/60'
              }`}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div>
                  <p className="text-[0.9375rem]">{row.name}</p>
                  <p className="mt-0.5 text-[0.8125rem] text-stone">
                    <a href={`mailto:${row.email}`} className="link-sweep">
                      {row.email}
                    </a>
                    {row.phone && (
                      <>
                        {' \u00B7 '}
                        <a href={`tel:${row.phone}`} className="link-sweep">
                          {row.phone}
                        </a>
                      </>
                    )}
                  </p>
                </div>
                <p className="text-[0.75rem] text-stone">
                  {IST.format(row.createdAt)}
                  {row.topic ? ` \u00B7 ${row.topic}` : ''}
                </p>
              </div>

              <p className="mt-4 whitespace-pre-wrap text-[0.875rem] leading-relaxed text-graphite">
                {row.message}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-line/60 pt-4">
                <span className="eyebrow text-stone">{row.status}</span>
                {row.handledBy && (
                  <span className="text-[0.75rem] text-stone">
                    by {row.handledBy}
                  </span>
                )}
                <span className="flex-1" />
                {(['new', 'replied', 'closed'] as const)
                  .filter((status) => status !== row.status)
                  .map((status) => (
                    <form key={status} action={setEnquiryStatus}>
                      <input type="hidden" name="id" value={row.id} />
                      <input type="hidden" name="status" value={status} />
                      <button type="submit" className="eyebrow link-quiet text-stone">
                        Mark {status}
                      </button>
                    </form>
                  ))}
              </div>
            </li>
          ))}
        </ul>
      )}

      <section className="mt-14">
        <h2 className="font-display text-[1.5rem]">Mailing list</h2>
        <p className="mt-1 text-[0.8125rem] text-stone">
          {subscribers.length} most recent sign-ups.
        </p>
        <ul className="mt-5 divide-y divide-line/60 border-y border-line/60">
          {subscribers.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center gap-3 py-3 text-[0.875rem]">
              <span className="text-graphite">{row.email}</span>
              <span className="eyebrow text-[0.625rem] text-stone">{row.status}</span>
              <span className="flex-1" />
              <span className="text-[0.75rem] text-stone">
                {IST.format(row.createdAt)}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
