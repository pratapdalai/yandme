/**
 * The rules for turning what someone types into a product.
 *
 *   npm test
 *
 * No database and no server: these are the pure parts, and they run in
 * the fast tier because the add-a-piece form in the browser and the
 * action on the server both import them. If the two ever disagreed,
 * the handle shown in the field would not be the handle stored, and
 * the first anyone would know is a 404 on a piece they just published.
 */
import {
  SIZES,
  categoryCode,
  isSizeName,
  rupeesToPaise,
  slugifyHandle,
  suggestSku,
  taxRateBpFor,
  toLines,
  variantSku,
} from '@/lib/product-authoring';

let failures = 0;
function expect(label: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failures += 1;
  console.log(
    `${ok ? 'PASS' : 'FAIL'}  ${label}${ok ? '' : `  got=${JSON.stringify(got)} want=${JSON.stringify(want)}`}`,
  );
}

/* ------------------------------------------------------------------ */
console.log('\nThe handle is the URL, so it has to be predictable');
/* ------------------------------------------------------------------ */

expect('a plain name', slugifyHandle('Noor Kurta Set'), 'noor-kurta-set');
expect('case is dropped', slugifyHandle('ZOYA Sequin LEHENGA'), 'zoya-sequin-lehenga');
expect(
  'punctuation becomes one separator',
  slugifyHandle("Rosa's  Chikankari — Set!"),
  'rosa-s-chikankari-set',
);
expect(
  'accents are folded, not deleted',
  slugifyHandle('Rosé Café Dress'),
  'rose-cafe-dress',
);
expect('devanagari leaves nothing to slug', slugifyHandle('साड़ी'), '');
expect('surrounding dashes are trimmed', slugifyHandle('--Alba--'), 'alba');
expect('nothing usable gives nothing', slugifyHandle('!!! ???'), '');
expect('an empty name is empty, not a dash', slugifyHandle(''), '');

/* The column is varchar(160). Slicing can land mid-separator, and a
 * trailing hyphen would be a different handle from the one the form
 * displayed - so the trim has to happen after the cut, not before. */
const long = slugifyHandle(`${'a'.repeat(158)} bcdef`);
expect('truncated to the column width', long.length <= 160, true);
expect('and never left ending in a dash', long.endsWith('-'), false);

/* ------------------------------------------------------------------ */
console.log('\nStyle codes carry on from what is already there');
/* ------------------------------------------------------------------ */

expect('an empty collection starts at 001', suggestSku('DR', []), 'YM-DR-001');
expect(
  'otherwise it keeps the catalogue rhythm of three',
  suggestSku('DR', ['YM-DR-101', 'YM-DR-104', 'YM-DR-107']),
  'YM-DR-110',
);
expect(
  'order of the list does not matter',
  suggestSku('CO', ['YM-CO-210', 'YM-CO-201']),
  'YM-CO-213',
);
expect(
  'a code typed out of sequence is still counted',
  suggestSku('KS', ['YM-KS-301', 'YM-KS-999']),
  'YM-KS-1002',
);
expect(
  'another collection does not raise this one',
  suggestSku('SR', ['YM-DR-116', 'YM-SR-401']),
  'YM-SR-404',
);
expect(
  'a lowercase code still matches',
  suggestSku('OC', ['ym-oc-507']),
  'YM-OC-510',
);
expect(
  'something that is not a style code is ignored',
  suggestSku('DR', ['SAMPLE', 'YM-DR-101']),
  'YM-DR-104',
);

/* ------------------------------------------------------------------ */
console.log('\nCategory codes match what is already on invoices');
/* ------------------------------------------------------------------ */

/* 'sarees' is SR, not SA. Only the lookup table knows that, and
 * getting it wrong would print a style code that matches nothing. */
expect('sarees is SR', categoryCode('sarees'), 'SR');
expect('occasion is OC', categoryCode('occasion'), 'OC');
expect('kurta-sets is KS', categoryCode('kurta-sets'), 'KS');
expect('co-ords is CO', categoryCode('co-ords'), 'CO');
expect('dresses is DR', categoryCode('dresses'), 'DR');
expect('a new two-word collection takes initials', categoryCode('bridal-wear'), 'BW');
expect('a new one-word collection takes two letters', categoryCode('jackets'), 'JA');
expect('a one-letter name is padded, not short', categoryCode('x'), 'XX');

/* ------------------------------------------------------------------ */
console.log('\nVariant codes have to match what db:seed built');
/* ------------------------------------------------------------------ */

expect('a simple size', variantSku('YM-DR-101', 'M'), 'YM-DR-101-M');
/* "Free Size" loses its space. If this ever changed, a piece created
 * in the admin would carry a different code from an identical one
 * created by the seed. */
expect('Free Size closes up', variantSku('YM-SR-401', 'Free Size'), 'YM-SR-401-FREESIZE');
expect('lowercase is raised', variantSku('YM-DR-101', 'xl'), 'YM-DR-101-XL');

/* ------------------------------------------------------------------ */
console.log('\nGST is decided by the price, and ends up on an invoice');
/* ------------------------------------------------------------------ */

expect('below one thousand rupees is 5%', taxRateBpFor(99_900), 500);
/* The boundary is "at or above", so ₹1,000 exactly is the higher
 * band. An off-by-one here under-charges tax on every order of a
 * piece priced at exactly a thousand. */
expect('exactly one thousand is 12%', taxRateBpFor(100_000), 1200);
expect('above is 12%', taxRateBpFor(100_100), 1200);
expect('a rupee is 5%', taxRateBpFor(100), 500);

/* ------------------------------------------------------------------ */
console.log('\nRupees typed by a person');
/* ------------------------------------------------------------------ */

expect('a plain number', rupeesToPaise('5890'), 589_000);
expect('with a comma', rupeesToPaise('5,890'), 589_000);
expect('with a rupee sign and a space', rupeesToPaise('₹ 5,890'), 589_000);
expect('with paise', rupeesToPaise('5890.50'), 589_050);
expect('letters are refused', rupeesToPaise('five thousand'), null);
expect('a negative is refused', rupeesToPaise('-100'), null);
expect('three decimal places are refused', rupeesToPaise('10.555'), null);
expect('an empty string is refused', rupeesToPaise(''), null);

/* ------------------------------------------------------------------ */
console.log('\nBulleted facts from a textarea');
/* ------------------------------------------------------------------ */

expect(
  'one per line, trimmed',
  toLines('  Unlined \n Side pockets '),
  ['Unlined', 'Side pockets'],
);
/* An empty string stored in `details` renders as an empty bullet on
 * the product page, which is why blanks are dropped rather than kept. */
expect('blank lines are dropped', toLines('A\n\n\nB'), ['A', 'B']);
expect('nothing at all gives an empty list', toLines('   \n  '), []);
expect(
  'the count is capped',
  toLines(Array.from({ length: 30 }, (_, i) => `line ${i}`).join('\n')).length,
  12,
);
expect(
  'and each line is capped',
  toLines('x'.repeat(500))[0]?.length,
  200,
);

/* ------------------------------------------------------------------ */
console.log('\nSizes');
/* ------------------------------------------------------------------ */

expect('the canonical list', [...SIZES], ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Free Size']);
expect('a real size', isSizeName('Free Size'), true);
expect('an invented size is refused', isSizeName('Medium'), false);
expect('case matters', isSizeName('m'), false);

console.log(failures === 0 ? '\nall passed' : `\n${failures} failed`);
process.exit(failures === 0 ? 0 : 1);
