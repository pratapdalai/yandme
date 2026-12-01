import { desc, inArray } from 'drizzle-orm';
import { redirect } from 'next/navigation';

import { db } from '@/db/client';
import { dataRequests } from '@/db/schema';
import { getSessionUser } from '@/lib/admin-session';
import { can } from '@/lib/permissions';

import { RequestRow, type RequestRowData } from './RequestRow';

export const metadata = { title: 'Data requests' };
export const dynamic = 'force-dynamic';

const IST = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
});

export default async function DataRequestsPage() {
  const user = await getSessionUser();
  if (!user) redirect('/admin/login');

  const rows = await db
    .select()
    .from(dataRequests)
    .orderBy(desc(dataRequests.createdAt))
    .limit(200);

  const now = Date.now();
  const shaped: RequestRowData[] = rows.map((row) => ({
    id: row.id,
    reference: row.reference,
    kind: row.kind,
    email: row.email,
    phone: row.phone,
    name: row.name,
    detail: row.detail,
    status: row.status,
    resolutionNote: row.resolutionNote,
    handledBy: row.handledBy,
    received: IST.format(row.createdAt),
    ageDays: Math.floor((now - row.createdAt.getTime()) / 86_400_000),
  }));

  const open = shaped.filter(
    (r) => r.status === 'received' || r.status === 'in_progress',
  );
  const closed = shaped.filter((r) => !open.includes(r));

  return (
    <div>
      <h1 className="display-sm font-display">Data requests</h1>
      <p className="mt-3 max-w-2xl text-[0.9375rem] leading-relaxed text-graphite">
        People asking to see, correct or delete what we hold about them. The
        law gives them that right and expects an answer; anything still open
        after 30 days is flagged.
      </p>

      {!can(user, 'team:manage') && (
        <p className="mt-5 max-w-2xl border border-line/70 bg-bone/40 px-4 py-3 text-[0.8125rem] leading-relaxed text-graphite">
          You can read these and record what was done. Erasing customer data
          is owner-only.
        </p>
      )}

      <h2 className="eyebrow mt-10 text-stone">
        Open ({open.length})
      </h2>
      {open.length === 0 ? (
        <p className="mt-4 text-[0.875rem] text-stone">Nothing waiting.</p>
      ) : (
        <ul className="mt-2 border-t border-line/70">
          {open.map((request) => (
            <RequestRow
              key={request.id}
              request={request}
              canErase={can(user, 'team:manage')}
            />
          ))}
        </ul>
      )}

      {closed.length > 0 && (
        <>
          <h2 className="eyebrow mt-14 text-stone">
            Closed ({closed.length})
          </h2>
          <ul className="mt-2 border-t border-line/70">
            {closed.map((request) => (
              <RequestRow
                key={request.id}
                request={request}
                canErase={false}
              />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
