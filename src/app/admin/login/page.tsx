import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { getSessionUser } from '@/lib/admin-session';
import { isInternalPath } from '@/lib/editable-paths';
import { LoginForm } from './LoginForm';
import { site } from '@/config/site';

export const metadata: Metadata = {
  title: 'Sign in',
  robots: { index: false, follow: false },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;

  /* Sending an already signed-in person to the dashboard is decided
   * HERE rather than in src/proxy.ts, and the difference matters.
   *
   * The proxy runs on the edge and cannot reach MySQL, so all it can
   * ask is whether a cookie exists. This can ask whether the session
   * behind it is real. A cookie outlives its session - 7 days against
   * 8 idle hours - so deciding on its existence meant that once a
   * session expired, /admin bounced here and here bounced back to
   * /admin, forever, and the only way out was knowing to clear your
   * cookies.
   *
   * With a stale cookie, getSessionUser() returns null and the form
   * renders. Signing in overwrites the cookie, so it heals itself. */
  const user = await getSessionUser();
  if (user) {
    /* Checked, because `next` is a query parameter: without this, a
     * link to /admin/login?next=https://… would send someone who is
     * signed in straight off the site. */
    redirect(next && isInternalPath(next) ? next : '/admin');
  }

  return (
    <div className="flex min-h-svh items-center justify-center bg-bone/40 px-5 py-16">
      <div className="w-full max-w-sm">
        <p className="eyebrow text-center text-sienna">{site.name}</p>
        <h1 className="font-display mt-3 text-center text-[2rem] leading-tight">
          Back office
        </h1>
        <p className="mt-2 text-center text-[0.8125rem] leading-relaxed text-stone">
          One sign-in for everyone. What you see after it depends on
          whether you are an owner or staff.
        </p>

        <div className="mt-8 border border-line/70 bg-porcelain p-7">
          <LoginForm next={next} />
        </div>
      </div>
    </div>
  );
}
