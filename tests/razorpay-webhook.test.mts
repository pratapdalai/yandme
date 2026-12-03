/**
 * The webhook, against a running server and the real database.
 *
 *   RAZORPAY_WEBHOOK_SECRET=whsec_test_local npm start &
 *   BASE_URL=http://localhost:3000 npm run test:webhook
 *
 * This is the money path. The signature unit tests prove the maths;
 * these prove that a correctly signed event actually moves an order to
 * paid, that a repeat delivery does not move it twice, and that a
 * forged one changes nothing. Each test plants its own order and
 * removes it afterwards.
 */
import crypto from 'node:crypto';
import mysql from 'mysql2/promise';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
/* Must match what the server was started with. */
const SECRET = process.env.RAZORPAY_WEBHOOK_SECRET ?? 'whsec_test_local';

let failures = 0;
function expect(label: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failures += 1;
  console.log(
    `${ok ? 'PASS' : 'FAIL'}  ${label}${ok ? '' : `  got=${JSON.stringify(got)} want=${JSON.stringify(want)}`}`,
  );
}

try {
  await fetch(BASE, { signal: AbortSignal.timeout(5000) });
} catch {
  console.log(`\nNo server at ${BASE}. Start one with npm start.`);
  process.exit(1);
}

const url = new URL(process.env.DATABASE_URL!);
const db = await mysql.createConnection({
  host: url.hostname,
  port: Number(url.port || 3306),
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  database: url.pathname.slice(1),
});

const stamp = Date.now();
const TOTAL = 589000;

/** Plant an unpaid order and return its id and identifiers. */
async function plantOrder(suffix: string) {
  const orderNumber = `TEST-RZP-${stamp}-${suffix}`;
  const linkId = `plink_test_${stamp}_${suffix}`;
  const [res] = await db.query<mysql.ResultSetHeader>(
    `INSERT INTO orders
       (order_number, phone, channel, status, financial_status,
        total_paise, payment_gateway, gateway_order_id)
     VALUES (?,?,?,?,?,?,?,?)`,
    [orderNumber, '+919800000099', 'web', 'open', 'pending', TOTAL, 'razorpay', linkId],
  );
  return { id: res.insertId, orderNumber, linkId };
}

async function readOrder(id: number) {
  const [rows] = await db.query<mysql.RowDataPacket[]>(
    `SELECT financial_status, total_paid_paise, gateway_payment_id, paid_at
       FROM orders WHERE id = ?`,
    [id],
  );
  return rows[0];
}

async function countEvents(id: number) {
  const [rows] = await db.query<mysql.RowDataPacket[]>(
    'SELECT COUNT(*) AS n FROM order_events WHERE order_id = ?',
    [id],
  );
  return Number(rows[0]!.n);
}

/** Post a payment_link.paid event, signed the way Razorpay signs it. */
async function deliver(
  body: unknown,
  opts: { signature?: string } = {},
) {
  const raw = JSON.stringify(body);
  const signature =
    opts.signature ??
    crypto.createHmac('sha256', SECRET).update(raw).digest('hex');

  return fetch(`${BASE}/api/razorpay/webhook`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-razorpay-signature': signature,
    },
    body: raw,
  });
}

const linkPaid = (linkId: string, reference: string, amountPaid: number) => ({
  event: 'payment_link.paid',
  payload: {
    payment_link: {
      entity: {
        id: linkId,
        reference_id: reference,
        status: 'paid',
        amount: TOTAL,
        amount_paid: amountPaid,
      },
    },
    payment: {
      entity: {
        id: `pay_test_${stamp}`,
        order_id: null,
        amount: amountPaid,
        currency: 'INR',
        status: 'captured',
        method: 'upi',
      },
    },
  },
});

const planted: number[] = [];

try {
  /* ---------------------------------------------------------------- */
  console.log('\nA signed event settles the order');
  /* ---------------------------------------------------------------- */

  const a = await plantOrder('ok');
  planted.push(a.id);

  const before = await readOrder(a.id);
  expect('starts pending', before!.financial_status, 'pending');

  const res1 = await deliver(linkPaid(a.linkId, a.orderNumber, TOTAL));
  expect('webhook accepted', res1.status, 200);

  const after = await readOrder(a.id);
  expect('order is paid', after!.financial_status, 'paid');
  expect('amount recorded', Number(after!.total_paid_paise), TOTAL);
  expect('payment id recorded', after!.gateway_payment_id, `pay_test_${stamp}`);
  expect('paid_at stamped', after!.paid_at !== null, true);
  expect('one event written', await countEvents(a.id), 1);

  /* ---------------------------------------------------------------- */
  console.log('\nA repeat delivery changes nothing');
  /* ---------------------------------------------------------------- */

  const res2 = await deliver(linkPaid(a.linkId, a.orderNumber, TOTAL));
  expect('still accepted', res2.status, 200);
  expect('reported as already settled', (await res2.json()).outcome, 'already');
  expect('no second event row', await countEvents(a.id), 1);
  const afterTwice = await readOrder(a.id);
  expect('total not doubled', Number(afterTwice!.total_paid_paise), TOTAL);

  /* ---------------------------------------------------------------- */
  console.log('\nA forged event changes nothing');
  /* ---------------------------------------------------------------- */

  const b = await plantOrder('forged');
  planted.push(b.id);

  const forged = await deliver(linkPaid(b.linkId, b.orderNumber, TOTAL), {
    signature: 'deadbeef'.repeat(8),
  });
  expect('refused with 401', forged.status, 401);
  expect('order untouched', (await readOrder(b.id))!.financial_status, 'pending');
  expect('no event written', await countEvents(b.id), 0);

  const unsigned = await fetch(`${BASE}/api/razorpay/webhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(linkPaid(b.linkId, b.orderNumber, TOTAL)),
  });
  expect('an unsigned event is refused', unsigned.status, 401);
  expect('still untouched', (await readOrder(b.id))!.financial_status, 'pending');

  /* ---------------------------------------------------------------- */
  console.log('\nA short payment does not read as settled');
  /* ---------------------------------------------------------------- */

  const c = await plantOrder('short');
  planted.push(c.id);

  await deliver(linkPaid(c.linkId, c.orderNumber, 100));
  const shortPaid = await readOrder(c.id);
  expect('marked partially paid', shortPaid!.financial_status, 'partially_paid');
  expect('paid_at not stamped', shortPaid!.paid_at, null);

  /* ---------------------------------------------------------------- */
  console.log('\nUnknown and ignorable events');
  /* ---------------------------------------------------------------- */

  const unknown = await deliver(
    linkPaid(`plink_does_not_exist_${stamp}`, 'TEST-RZP-nope', TOTAL),
  );
  expect('an unknown order is acknowledged', unknown.status, 200);
  expect('and reported unknown', (await unknown.json()).outcome, 'unknown');

  const refund = await deliver({ event: 'refund.created', payload: {} });
  expect('an event we ignore is acknowledged', refund.status, 200);
  expect('and named', (await refund.json()).ignored, 'refund.created');

  const garbage = await fetch(`${BASE}/api/razorpay/webhook`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-razorpay-signature': crypto
        .createHmac('sha256', SECRET)
        .update('not json at all')
        .digest('hex'),
    },
    body: 'not json at all',
  });
  expect('a signed non-JSON body is acknowledged, not retried', garbage.status, 200);

  /* ---------------------------------------------------------------- */
  console.log('\nThe return URL refuses a forged signature');
  /* ---------------------------------------------------------------- */

  const d = await plantOrder('return');
  planted.push(d.id);

  const ret = await fetch(
    `${BASE}/api/razorpay/return?razorpay_payment_id=pay_x&razorpay_payment_link_id=${d.linkId}` +
      `&razorpay_payment_link_reference_id=${d.orderNumber}&razorpay_payment_link_status=paid` +
      `&razorpay_signature=deadbeef&order=${d.orderNumber}`,
    { redirect: 'manual' },
  );
  expect('redirects rather than erroring', [302, 303, 307].includes(ret.status), true);
  expect(
    'and did not mark it paid',
    (await readOrder(d.id))!.financial_status,
    'pending',
  );
} finally {
  for (const id of planted) {
    await db.query('DELETE FROM order_events WHERE order_id = ?', [id]);
    await db.query('DELETE FROM orders WHERE id = ?', [id]);
  }
  await db.end();
}

console.log(failures === 0 ? '\nall passed' : `\n${failures} failed`);
process.exit(failures === 0 ? 0 : 1);
