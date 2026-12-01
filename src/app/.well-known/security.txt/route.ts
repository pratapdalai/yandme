import { site } from '@/config/site';

/* ==================================================================
 *  /.well-known/security.txt  (RFC 9116)
 *  ------------------------------------------------------------------
 *  Where a security researcher looks first when they find something.
 *
 *  Without this, someone who notices a problem either gives up or
 *  reports it through the contact form, where it sits behind sizing
 *  questions. A named route costs nothing and is the difference
 *  between hearing about a flaw and reading about it.
 *
 *  Expires is required by the RFC and is meant to be refreshed. It is
 *  computed a year ahead rather than hard-coded, so the file cannot
 *  quietly go stale - a stale security.txt reads as an abandoned site.
 * ================================================================== */

export const dynamic = 'force-dynamic';

export function GET() {
  const expires = new Date();
  expires.setFullYear(expires.getFullYear() + 1);

  const body = [
    `Contact: mailto:${site.email}`,
    `Expires: ${expires.toISOString()}`,
    'Preferred-Languages: en',
    `Canonical: ${site.url}/.well-known/security.txt`,
    '',
    '# Thank you for looking.',
    '#',
    '# This is a small clothing shop, not a bug bounty. We have no',
    '# money to pay, but we will read what you send, act on it, and',
    '# credit you if you want.',
    '#',
    '# Please do not run automated scanners against the live site, and',
    '# please do not access, change or delete another customer’s data',
    '# to demonstrate a problem - describe it instead.',
    '',
  ].join('\n');

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=86400',
    },
  });
}
