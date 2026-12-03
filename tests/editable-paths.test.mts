/**
 * Where an editable page is allowed to point.
 *
 *   npm test
 *
 * Both of these guard a value that a settings row supplies and a
 * customer-facing page then acts on. A link becomes a <Link href> on
 * the shop's own home page, so an absolute URL there is a way to send
 * customers off the site from a page that looks entirely genuine. An
 * image path becomes an <Image src>, so an absolute URL there points
 * the shop's photography at someone else's server.
 *
 * Neither is reachable without admin access or database access. They
 * are checked anyway, because "only an owner can do that" stops being
 * reassuring the day a session is stolen, and because a check is far
 * cheaper than the incident.
 */
import {
  isAllowedImagePath,
  isInternalPath,
} from '@/lib/editable-paths';

let failures = 0;
function expect(label: string, got: unknown, want: unknown) {
  const ok = got === want;
  if (!ok) failures += 1;
  console.log(
    `${ok ? 'PASS' : 'FAIL'}  ${label}${ok ? '' : `  got=${JSON.stringify(got)} want=${JSON.stringify(want)}`}`,
  );
}

/* ------------------------------------------------------------------ */
console.log('\nImage paths');
/* ------------------------------------------------------------------ */

expect('a shipped image', isAllowedImagePath('/images/hero/hero-primary.png'), true);
expect('an uploaded image', isAllowedImagePath('/uploads/2026/ab12cd34.jpg'), true);
expect('blank means no photograph', isAllowedImagePath(''), true);

expect('an absolute URL is refused', isAllowedImagePath('https://evil.test/x.png'), false);
expect('protocol-relative is refused', isAllowedImagePath('//evil.test/x.png'), false);
expect('a data URI is refused', isAllowedImagePath('data:image/svg+xml,<svg/>'), false);
expect('another folder is refused', isAllowedImagePath('/etc/passwd'), false);
expect('a bare filename is refused', isAllowedImagePath('hero.png'), false);
/* The path is a URL, so a query or a fragment in it is either a
 * mistake or an attempt to smuggle something past the prefix check. */
expect('a query string is refused', isAllowedImagePath('/images/a.png?x=1'), false);
expect('a fragment is refused', isAllowedImagePath('/images/a.png#x'), false);
expect('whitespace is refused', isAllowedImagePath('/images/a b.png'), false);

/* ------------------------------------------------------------------ */
console.log('\nLink paths');
/* ------------------------------------------------------------------ */

expect('a collection', isInternalPath('/collections/occasion'), true);
expect('the shop', isInternalPath('/shop'), true);
expect('the root', isInternalPath('/'), true);
expect('a fragment is fine on a link', isInternalPath('/contact#faq'), true);
expect('a query is fine on a link', isInternalPath('/shop?sort=new'), true);

expect('http is refused', isInternalPath('https://evil.test'), false);
/* The one that looks internal and is not: the browser reads
 * //evil.test as a host, so this leaves the site. */
expect('protocol-relative is refused', isInternalPath('//evil.test'), false);
/* Some browsers normalise a backslash to a slash, so /\evil.test is
 * read as a host too. */
expect('a backslash host is refused', isInternalPath('/\\evil.test'), false);
expect('a backslash anywhere is refused', isInternalPath('/shop\\x'), false);
expect('javascript: is refused', isInternalPath('javascript:alert(1)'), false);
expect('a relative path is refused', isInternalPath('shop'), false);
expect('blank is refused', isInternalPath(''), false);
expect('whitespace is refused', isInternalPath('/sh op'), false);

console.log(failures === 0 ? '\nall passed' : `\n${failures} failed`);
process.exit(failures === 0 ? 0 : 1);
