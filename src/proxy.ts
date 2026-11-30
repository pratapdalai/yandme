import { NextResponse, type NextRequest } from 'next/server';

import { SESSION_COOKIE } from '@/lib/admin-session.constants';

/**
 * A cheap first gate on /admin.
 *
 * Next 16 renamed this convention from `middleware` to `proxy`.
 *
 * Middleware runs on the edge runtime and cannot reach MySQL, so all it
 * can do is check that a session cookie exists. That is a convenience,
 * not a security control - a forged cookie passes here. The real check
 * is in src/app/admin/(dashboard)/layout.tsx, which resolves the token
 * against the database on every request.
 */
export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === '/admin/login') {
    // Already signed in? Skip the form.
    if (request.cookies.get(SESSION_COOKIE)?.value) {
      return NextResponse.redirect(new URL('/admin', request.url));
    }
    return NextResponse.next();
  }

  if (!request.cookies.get(SESSION_COOKIE)?.value) {
    const login = new URL('/admin/login', request.url);
    // Send them back where they were trying to go.
    if (pathname !== '/admin') login.searchParams.set('next', pathname);
    return NextResponse.redirect(login);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin', '/admin/:path*'],
};
