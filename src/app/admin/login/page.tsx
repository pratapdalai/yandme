import type { Metadata } from 'next';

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
