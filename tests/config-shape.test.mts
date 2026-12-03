/**
 * Reconciling stored settings against their defaults.
 *
 *   npm test
 *
 * This is the function the whole configurable-site idea rests on. A
 * settings row is JSON that may have been written by an older version
 * of a form, by hand in phpMyAdmin, or by a version of the site with a
 * different idea of the shape. If it lets a bad value through, a
 * customer-facing page renders wrong; if it is too strict, a
 * shopkeeper's wording silently reverts to the shipped copy and they
 * have no idea why.
 */
import { reconcile } from '@/lib/config-shape';

let failures = 0;
function expect(label: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failures += 1;
  console.log(
    `${ok ? 'PASS' : 'FAIL'}  ${label}${ok ? '' : `  got=${JSON.stringify(got)} want=${JSON.stringify(want)}`}`,
  );
}

/* ------------------------------------------------------------------ */
console.log('\nStrings');
/* ------------------------------------------------------------------ */

expect('a stored string wins', reconcile('default', 'stored'), 'stored');
expect('an empty string falls back', reconcile('default', ''), 'default');
/* Someone clearing a field and saving leaves whitespace more often
 * than not, and a heading of three spaces is a gap on the page. */
expect('whitespace falls back', reconcile('default', '   '), 'default');
expect('a number falls back', reconcile('default', 42), 'default');
expect('null falls back', reconcile('default', null), 'default');
expect('undefined falls back', reconcile('default', undefined), 'default');
expect('an object falls back', reconcile('default', { a: 1 }), 'default');

/* ------------------------------------------------------------------ */
console.log('\nNumbers');
/* ------------------------------------------------------------------ */

expect('a stored number wins', reconcile(100, 250), 250);
expect('zero is a real value, not a blank', reconcile(100, 0), 0);
expect('a negative falls back', reconcile(100, -1), 100);
expect('NaN falls back', reconcile(100, NaN), 100);
expect('Infinity falls back', reconcile(100, Infinity), 100);
/* JSON.stringify turns Infinity into null, so this is what actually
 * comes back out of the column after someone stored one. */
expect('and the null it becomes in JSON falls back', reconcile(100, null), 100);
expect('a numeric string falls back', reconcile(100, '250'), 100);

/* ------------------------------------------------------------------ */
console.log('\nBooleans');
/* ------------------------------------------------------------------ */

expect('false is a real value', reconcile(true, false), false);
expect('true over false', reconcile(false, true), true);
expect('a truthy string falls back', reconcile(false, 'yes'), false);
expect('1 is not true', reconcile(false, 1), false);

/* ------------------------------------------------------------------ */
console.log('\nLists');
/* ------------------------------------------------------------------ */

expect(
  'a list of strings',
  reconcile(['a', 'b'], ['one', 'two', 'three']),
  ['one', 'two', 'three'],
);
/* "No announcements" is a legitimate thing to want, so an empty
 * stored list is kept rather than treated as missing. */
expect('an empty list is kept', reconcile(['a'], []), []);
expect('a non-list falls back', reconcile(['a', 'b'], 'nope'), ['a', 'b']);
expect('null falls back', reconcile(['a', 'b'], null), ['a', 'b']);
/* Each item is checked against the first default's SHAPE with its
 * content emptied, so one bad entry costs that entry rather than the
 * whole list - and never borrows another entry's words. */
expect(
  'a bad item is emptied, others survive',
  reconcile(['x'], ['good', 42, 'also good']),
  ['good', '', 'also good'],
);

/* ------------------------------------------------------------------ */
console.log('\nObjects merge rather than failing whole');
/* ------------------------------------------------------------------ */

const point = { icon: 'leaf', title: 'Default title', body: 'Default body' };

expect(
  'a complete object wins outright',
  reconcile(point, { icon: 'star', title: 'Theirs', body: 'Their words' }),
  { icon: 'star', title: 'Theirs', body: 'Their words' },
);
/* The important one. A row written before `body` existed must not
 * throw away the title someone wrote - that is the difference between
 * adding a field and losing a page of copy. */
expect(
  'a partial object keeps what it has',
  reconcile(point, { title: 'Theirs' }),
  { icon: 'leaf', title: 'Theirs', body: 'Default body' },
);
expect(
  'one bad field costs one field',
  reconcile(point, { icon: 99, title: 'Theirs', body: 'Their words' }),
  { icon: 'leaf', title: 'Theirs', body: 'Their words' },
);
expect(
  'keys the default does not have are dropped',
  reconcile(point, { title: 'Theirs', script: 'alert(1)' }),
  { icon: 'leaf', title: 'Theirs', body: 'Default body' },
);
expect('an array where an object belongs falls back', reconcile(point, ['a']), point);
expect('a string where an object belongs falls back', reconcile(point, 'x'), point);
expect('null falls back', reconcile(point, null), point);

/* ------------------------------------------------------------------ */
console.log('\nA list of objects, which is most page content');
/* ------------------------------------------------------------------ */

/* The one that matters for a lookbook. An item keeps the SHAPE of
 * the first default and none of its content: a plate saved with no
 * product link must not inherit plate one's link and send customers
 * to the wrong dress, and a plate missing its title must not display
 * plate one's title. */
expect(
  'an item takes the shape of the first default, never its words',
  reconcile(
    [point],
    [
      { icon: 'a', title: 'One', body: 'First' },
      { title: 'Two' },
      'not an object',
    ],
  ),
  [
    { icon: 'a', title: 'One', body: 'First' },
    { icon: '', title: 'Two', body: '' },
    { icon: '', title: '', body: '' },
  ],
);

/* An empty string in a list item is meaningful - "this plate links to
 * nothing" - and must survive rather than being read as absent. */
expect(
  'a deliberately empty field in an item stays empty',
  reconcile(
    [{ title: 'Default', link: '/default' }],
    [{ title: 'Mine', link: '' }],
  ),
  [{ title: 'Mine', link: '' }],
);

/* ------------------------------------------------------------------ */
console.log('\nNesting, which is what an editable page looks like');
/* ------------------------------------------------------------------ */

const about = {
  title: 'Our story',
  lede: 'Shipped wording',
  image: { src: '/images/a.png', alt: 'Shipped alt' },
  principles: [{ title: 'Default', body: 'Default body' }],
  timeline: [{ year: '2021', text: 'Shipped' }],
};

expect(
  'a deep partial edit keeps everything it did not touch',
  reconcile(about, {
    lede: 'Their wording',
    image: { alt: 'Their alt' },
    principles: [{ title: 'Theirs' }, { title: 'Second', body: 'Second body' }],
  }),
  {
    title: 'Our story',
    lede: 'Their wording',
    image: { src: '/images/a.png', alt: 'Their alt' },
    principles: [
      { title: 'Theirs', body: '' },
      { title: 'Second', body: 'Second body' },
    ],
    timeline: [{ year: '2021', text: 'Shipped' }],
  },
);

/* ------------------------------------------------------------------ */
console.log('\nA settings row is untrusted JSON');
/* ------------------------------------------------------------------ */

/* Driven by the default's keys, so a stored object naming __proto__
 * is walked for keys the default has and that one is never among
 * them. Checked because the alternative is editing Object.prototype
 * for the whole process. */
const polluted = JSON.parse('{"title":"ok","__proto__":{"polluted":true}}');
const result = reconcile({ title: 'default' }, polluted);
expect('a __proto__ key is ignored', result, { title: 'ok' });
expect(
  'and nothing was written to the prototype',
  ({} as Record<string, unknown>).polluted,
  undefined,
);

expect(
  'a deeply wrong shape falls back without throwing',
  reconcile({ a: { b: { c: 'deep' } } }, { a: { b: 'flat' } }),
  { a: { b: { c: 'deep' } } },
);

console.log(failures === 0 ? '\nall passed' : `\n${failures} failed`);
process.exit(failures === 0 ? 0 : 1);
