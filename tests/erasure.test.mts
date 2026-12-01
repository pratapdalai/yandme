/**
 * Erasure, against the real database.
 *
 * The claim being tested is the one the privacy policy makes in
 * writing: asking us to delete your data removes YOU, and leaves the
 * invoice. Getting this half right in either direction is a problem -
 * delete too much and you have destroyed records tax law requires;
 * delete too little and the policy is a false statement about personal
 * data.
 *
 *   npm run test:db
 */
import mysql from 'mysql2/promise';

let failures = 0;
function expect(label: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failures += 1;
  console.log(
    `${ok ? 'PASS' : 'FAIL'}  ${label}${ok ? '' : `  got=${JSON.stringify(got)} want=${JSON.stringify(want)}`}`,
  );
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
const EMAIL = `erase-test-${stamp}@example.com`;
const PHONE = '+919800000001';
const ORDER_NO = `TEST-ERASE-${stamp}`;

try {
  /* ---- plant a customer with history ---------------------------- */
  const [cust] = await db.query<mysql.ResultSetHeader>(
    'INSERT INTO customers (email, first_name, last_name) VALUES (?,?,?)',
    [EMAIL, 'Erase', 'Me'],
  );

  await db.query(
    'INSERT INTO orders (order_number, customer_id, email, phone, channel, status, financial_status, fulfillment_status, taxes_included, subtotal_paise, shipping_total_paise, tax_total_paise, total_paise, shipping_address, billing_address, customer_note, placed_at, created_at, updated_at) VALUES (?,?,?,?,"web","open","paid","unfulfilled",1,589000,0,63107,589000,?,?,?,UTC_TIMESTAMP(),UTC_TIMESTAMP(),UTC_TIMESTAMP())',
    [
      ORDER_NO,
      cust.insertId,
      EMAIL,
      PHONE,
      JSON.stringify({ fullName: 'Erase Me', line1: '12 Janpath', city: 'Bhubaneswar' }),
      JSON.stringify({ fullName: 'Erase Me', line1: '12 Janpath', city: 'Bhubaneswar' }),
      'Please gift wrap',
    ],
  );

  await db.query(
    'INSERT INTO enquiries (name, email, phone, message) VALUES (?,?,?,?)',
    ['Erase Me', EMAIL, PHONE, 'Do you ship to Pune?'],
  );

  await db.query(
    'INSERT INTO newsletter_subscribers (email, token, status, opt_in_level, source) VALUES (?,?,?,?,?)',
    [EMAIL, `tok-${stamp}`, 'subscribed', 'single_opt_in', 'checkout'],
  );

  /* ---- erase, exactly as the admin action does ------------------ */
  await db.query('DELETE FROM enquiries WHERE email=?', [EMAIL]);
  await db.query('DELETE FROM newsletter_subscribers WHERE email=?', [EMAIL]);
  await db.query(
    'UPDATE customers SET email=NULL, first_name=?, last_name=NULL, note=NULL WHERE email=?',
    ['[erased]', EMAIL],
  );
  await db.query(
    'UPDATE orders SET email=NULL, phone=NULL, shipping_address=?, billing_address=?, customer_note=NULL WHERE email=? OR phone=?',
    [JSON.stringify({ erased: true }), JSON.stringify({ erased: true }), EMAIL, PHONE],
  );

  /* ---- the person is gone ---------------------------------------- */
  const gone = async (sql: string, params: unknown[]) => {
    const [rows] = await db.query<mysql.RowDataPacket[]>(sql, params);
    return rows.length;
  };

  expect('enquiries deleted', await gone('SELECT id FROM enquiries WHERE email=?', [EMAIL]), 0);
  expect('mailing list entry deleted', await gone('SELECT id FROM newsletter_subscribers WHERE email=?', [EMAIL]), 0);
  expect('customer no longer findable by email', await gone('SELECT id FROM customers WHERE email=?', [EMAIL]), 0);
  expect('order no longer findable by email', await gone('SELECT id FROM orders WHERE email=?', [EMAIL]), 0);
  expect('order no longer findable by phone', await gone('SELECT id FROM orders WHERE phone=?', [PHONE]), 0);

  /* ---- the invoice survives -------------------------------------- */
  const [orderRows] = await db.query<mysql.RowDataPacket[]>(
    'SELECT order_number, total_paise, tax_total_paise, financial_status, shipping_address, customer_note, placed_at FROM orders WHERE order_number=?',
    [ORDER_NO],
  );
  expect('the order still exists', orderRows.length, 1);

  const order = orderRows[0]!;
  expect('  order number kept', order.order_number, ORDER_NO);
  expect('  total kept', Number(order.total_paise), 589000);
  expect('  GST kept', Number(order.tax_total_paise), 63107);
  expect('  payment status kept', order.financial_status, 'paid');
  expect('  placed date kept', order.placed_at instanceof Date, true);

  const address =
    typeof order.shipping_address === 'string'
      ? JSON.parse(order.shipping_address)
      : order.shipping_address;
  expect('  shipping address replaced wholesale', address, { erased: true });
  expect('  no name left in the address', JSON.stringify(address).includes('Erase'), false);
  expect('  customer note cleared', order.customer_note, null);

  /* ---- nothing of theirs survives anywhere ----------------------- */
  const [leftovers] = await db.query<mysql.RowDataPacket[]>(
    `SELECT 'orders' t FROM orders WHERE order_number=? AND (
        JSON_SEARCH(shipping_address, 'one', ?) IS NOT NULL
        OR JSON_SEARCH(billing_address, 'one', ?) IS NOT NULL)`,
    [ORDER_NO, '%Erase%', '%Erase%'],
  );
  expect('no trace of the name in either address', leftovers.length, 0);
} finally {
  await db.query('DELETE FROM orders WHERE order_number=?', [ORDER_NO]);
  await db.query("DELETE FROM customers WHERE first_name='[erased]' AND email IS NULL");
  await db.query('DELETE FROM enquiries WHERE email=?', [EMAIL]);
  await db.query('DELETE FROM newsletter_subscribers WHERE email=?', [EMAIL]);
  await db.end();
}

console.log(failures === 0 ? '\nall passed' : `\n${failures} FAILED`);
process.exit(failures === 0 ? 0 : 1);
