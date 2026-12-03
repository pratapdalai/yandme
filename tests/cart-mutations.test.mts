/**
 * The shared cart writes, against the real database.
 *
 *   npm run test:db
 *
 * These exist because this logic now has two callers instead of one.
 * Two of them are the properties the extraction had to preserve and
 * that nothing in the UI would reveal if they broke:
 *
 *   - a request naming a variant that does not exist must not mint a
 *     cart, or the carts table fills with empty rows every time
 *     someone taps a size that has just gone
 *   - an item id belonging to another bag must not be editable by
 *     guessing the number
 */
import crypto from 'node:crypto';
import mysql from 'mysql2/promise';

import {
  MAX_PER_LINE,
  addVariantToCart,
  removeCartLine,
  setCartLineQuantity,
} from '@/lib/cart-mutations';

let failures = 0;
function expect(label: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failures += 1;
  console.log(
    `${ok ? 'PASS' : 'FAIL'}  ${label}${ok ? '' : `  got=${JSON.stringify(got)} want=${JSON.stringify(want)}`}`,
  );
}

const url = new URL(process.env.DATABASE_URL!);
const raw = await mysql.createConnection({
  host: url.hostname,
  port: Number(url.port || 3306),
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  database: url.pathname.slice(1),
});

/** A real, active variant to work with. */
const [variantRows] = await raw.query<mysql.RowDataPacket[]>(
  `SELECT v.id FROM product_variants v
     JOIN products p ON p.id = v.product_id
    WHERE v.is_active = 1 AND p.status = 'active'
    LIMIT 1`,
);
const VARIANT = Number(variantRows[0]!.id);

async function makeCart() {
  const token = crypto.randomBytes(24).toString('base64url');
  const [res] = await raw.query<mysql.ResultSetHeader>(
    'INSERT INTO carts (token) VALUES (?)',
    [token],
  );
  return res.insertId;
}

const countCarts = async () => {
  const [r] = await raw.query<mysql.RowDataPacket[]>(
    'SELECT COUNT(*) AS n FROM carts',
  );
  return Number(r[0]!.n);
};

const linesIn = async (cartId: number) => {
  const [r] = await raw.query<mysql.RowDataPacket[]>(
    'SELECT id, variant_id, quantity FROM cart_items WHERE cart_id = ? ORDER BY id',
    [cartId],
  );
  return r;
};

const carts: number[] = [];

try {
  /* ---------------------------------------------------------------- */
  console.log('\nA bad request leaves nothing behind');
  /* ---------------------------------------------------------------- */

  let resolverCalls = 0;
  const resolver = async () => {
    resolverCalls += 1;
    const id = await makeCart();
    carts.push(id);
    return id;
  };

  const before = await countCarts();

  const bad = await addVariantToCart(0, 1, resolver);
  expect('a zero variant id is refused', bad, {
    ok: false,
    reason: 'invalid_variant',
  });

  const missing = await addVariantToCart(99_999_999, 1, resolver);
  expect('an unknown variant is refused', missing, {
    ok: false,
    reason: 'unavailable',
  });

  expect('no cart was minted for either', resolverCalls, 0);
  expect('and the carts table is unchanged', await countCarts(), before);

  /* ---------------------------------------------------------------- */
  console.log('\nA good request adds one line');
  /* ---------------------------------------------------------------- */

  const good = await addVariantToCart(VARIANT, 1, resolver);
  expect('accepted', good.ok, true);
  expect('the cart was minted exactly once', resolverCalls, 1);

  const cartA = carts[carts.length - 1]!;
  const linesA = await linesIn(cartA);
  expect('one line', linesA.length, 1);
  expect('quantity one', Number(linesA[0]!.quantity), 1);
  if (good.ok) {
    expect('the price came from the database', good.variant.pricePaise > 0, true);
    expect('and the size is named', typeof good.variant.size, 'string');
  }

  /* ---------------------------------------------------------------- */
  console.log('\nAdding the same piece bumps the line');
  /* ---------------------------------------------------------------- */

  await addVariantToCart(VARIANT, 2, async () => cartA);
  const bumped = await linesIn(cartA);
  expect('still one line, not two', bumped.length, 1);
  expect('quantity is three', Number(bumped[0]!.quantity), 3);

  await addVariantToCart(VARIANT, 99, async () => cartA);
  const clamped = await linesIn(cartA);
  expect('clamped to the ceiling', Number(clamped[0]!.quantity), MAX_PER_LINE);

  /* ---------------------------------------------------------------- */
  console.log('\nOne bag cannot touch another');
  /* ---------------------------------------------------------------- */

  const cartB = await makeCart();
  carts.push(cartB);
  const lineInA = Number((await linesIn(cartA))[0]!.id);

  const crossUpdate = await setCartLineQuantity(cartB, lineInA, 1);
  expect('changing another bag line is refused', crossUpdate, false);
  expect(
    "and A's line is untouched",
    Number((await linesIn(cartA))[0]!.quantity),
    MAX_PER_LINE,
  );

  const crossRemove = await removeCartLine(cartB, lineInA);
  expect('removing another bag line is refused', crossRemove, false);
  expect("and A's line still exists", (await linesIn(cartA)).length, 1);

  /* ---------------------------------------------------------------- */
  console.log('\nQuantity and removal within your own bag');
  /* ---------------------------------------------------------------- */

  expect('setting a quantity works', await setCartLineQuantity(cartA, lineInA, 2), true);
  expect('it took', Number((await linesIn(cartA))[0]!.quantity), 2);

  expect('zero removes the line', await setCartLineQuantity(cartA, lineInA, 0), true);
  expect('gone', (await linesIn(cartA)).length, 0);

  expect(
    'removing an already-gone line reports false',
    await removeCartLine(cartA, lineInA),
    false,
  );
} finally {
  for (const id of carts) {
    await raw.query('DELETE FROM cart_items WHERE cart_id = ?', [id]);
    await raw.query('DELETE FROM carts WHERE id = ?', [id]);
  }
  await raw.end();
}

console.log(failures === 0 ? '\nall passed' : `\n${failures} failed`);
process.exit(failures === 0 ? 0 : 1);
