import { NextResponse, type NextRequest } from 'next/server';

import { SESSION_COOKIE } from '@/lib/admin-session.constants';
import { STATIC_SECURITY_HEADERS, buildCsp } from '@/lib/security-headers';

/**
 * Runs on every request. Two jobs.
 *
 * 1. SECURITY HEADERS. The Content Security Policy carries a nonce
 *    minted per response, so it cannot be a static header in
 *    next.config. Next.js reads the nonce back out of the CSP header
 *    we set here and stamps it onto its own bootstrap scripts; our one
 *    inline script reads it from the x-nonce request header.
 *
 * 2. A CHEAP FIRST GATE ON /admin. Next 16 renamed this convention
 *    from `middleware` to `proxy`. It runs on the edge runtime and
 *    cannot reach MySQL, so all it can do is notice whether a session
 *    cookie exists. That is a convenience, not a security control - a
 *    forged cookie passes here. The real check is in
 *    src/app/admin/(dashboard)/layout.tsx, which resolves the token
 *    against the database on every request.
 */
export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isDev = process.env.NODE_ENV !== 'production';

  /* 16 random bytes, base64. crypto.randomUUID is available on the
   * edge runtime and is cryptographically random, which is the only
   * property that matters: an attacker who can guess the nonce can
   * run whatever they like. */
  const nonce = crypto.randomUUID().replace(/-/g, '');

  /* Report-Only until CSP_ENFORCE is set.
   *
   * A policy shipped straight to enforcing is how a site goes blank
   * for everyone at once. In report-only mode the browser tells us
   * what it *would* have blocked and changes nothing, so the policy
   * can be checked against real traffic first. Flip CSP_ENFORCE=true
   * once the reports are clean. */
  const enforce = process.env.CSP_ENFORCE === 'true';
  const csp = buildCsp(nonce, isDev, enforce);
  const cspHeader = enforce
    ? 'Content-Security-Policy'
    : 'Content-Security-Policy-Report-Only';

  /* The nonce has to reach the page, and request headers are the only
   * channel from here into a server component. */
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  // Next looks for the policy here to nonce its own script tags.
  requestHeaders.set('Content-Security-Policy', csp);

  const withHeaders = (response: NextResponse) => {
    response.headers.set(cspHeader, csp);
    if (pathname.startsWith('/admin')) {
      response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
    }
    for (const [key, value] of Object.entries(STATIC_SECURITY_HEADERS)) {
      // HSTS over plain http is meaningless and confuses local work.
      if (key === 'Strict-Transport-Security' && isDev) continue;
      response.headers.set(key, value);
    }
    return response;
  };

  /* ---- admin gate ------------------------------------------------ */

  /* The login page is never redirected away from here.
   *
   * It used to bounce to /admin whenever a session cookie existed,
   * which deadlocked the moment a session expired. A session lasts 8
   * idle hours; the cookie lasts 7 days and is not removed when the
   * row behind it is. So anyone returning the next morning had a
   * cookie that no longer resolved, and:
   *
   *   /admin        - proxy sees a cookie, lets it through
   *                 - the layout asks MySQL, gets nobody, sends them
   *                   to /admin/login
   *   /admin/login  - proxy sees the same cookie, sends them back
   *
   * round and round until the browser gave up with
   * ERR_TOO_MANY_REDIRECTS, locking the admin out of their own shop
   * until they knew to clear cookies. The two gates disagreed: this
   * one can only see whether a cookie EXISTS, because the edge
   * runtime cannot reach the database, while the layout sees whether
   * it is VALID. Those answers match right up until a session
   * expires, and then they deadlock.
   *
   * So the "you are already signed in" redirect moved into the login
   * page itself, which runs in Node, can resolve the token properly,
   * and is therefore capable of telling a live session from a stale
   * cookie. */
  if (pathname === '/admin/login') {
    return withHeaders(
      NextResponse.next({ request: { headers: requestHeaders } }),
    );
  }

  if (pathname.startsWith('/admin')) {
    /* Belongs in no index, ever. As a header rather than only a meta
     * tag, because this also covers the redirect an anonymous visitor
     * gets and the non-HTML responses behind it - a meta tag only
     * exists on a page that rendered. */
    if (!request.cookies.get(SESSION_COOKIE)?.value) {
      const login = new URL('/admin/login', request.url);
      // Send them back where they were trying to go.
      if (pathname !== '/admin') login.searchParams.set('next', pathname);
      return withHeaders(NextResponse.redirect(login));
    }
  }

  return withHeaders(
    NextResponse.next({ request: { headers: requestHeaders } }),
  );
}

export const config = {
  /* Everything except the things that do not render HTML and are
   * served straight from disk. Static assets get their headers from
   * next.config; running this on each of them would cost a function
   * invocation per image for no benefit. */
  matcher: [
    {
      source:
        '/((?!_next/static|_next/image|favicon.ico|icons/|fonts/|images/|sw.js|manifest.webmanifest|robots.txt|sitemap.xml).*)',
      missing: [{ type: 'header', key: 'next-router-prefetch' }],
    },
  ],
};
