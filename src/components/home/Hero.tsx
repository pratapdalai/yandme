import Image from 'next/image';
import Link from 'next/link';

export function Hero() {
  return (
    <section className="hero-offset relative isolate flex min-h-[86svh] items-end overflow-hidden bg-ink text-porcelain lg:min-h-[92svh]">
      {/* Backdrop */}
      <Image
        src="/images/hero/hero-primary.png"
        alt="A model in a bone linen wrap dress, photographed in morning light"
        fill
        priority
        fetchPriority="high"
        sizes="100vw"
        className="kenburns -z-10 object-cover"
      />

      {/* Scrim - keeps the type readable whatever the photograph does */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-gradient-to-t from-noir/75 via-noir/25 to-noir/35"
      />

      <div className="shell w-full pb-14 pt-28 sm:pb-20 lg:pb-24">
        <div className="max-w-2xl">
          <p className="eyebrow fade-in text-porcelain/75">
            Autumn / Winter &mdash; Volume I
          </p>

          <h1
            className="display-xl font-display mt-5 text-shadow-soft"
            style={{ animation: 'rise-in 0.9s var(--ease-luxe) 0.1s both' }}
          >
            Quiet Light
          </h1>

          <p
            className="mt-6 max-w-md text-[0.9375rem] leading-relaxed text-porcelain/85 sm:text-[1rem]"
            style={{ animation: 'rise-in 0.9s var(--ease-luxe) 0.22s both' }}
          >
            Linen, chanderi and silk organza, cut in small batches and finished
            by hand. Made for the way you actually dress.
          </p>

          <div
            className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center"
            style={{ animation: 'rise-in 0.9s var(--ease-luxe) 0.34s both' }}
          >
            <Link href="/shop" className="btn btn-light">
              Shop the collection
            </Link>
            <Link
              href="/lookbook"
              className="btn border-porcelain/55 text-porcelain hover:bg-porcelain hover:text-ink"
            >
              View the lookbook
            </Link>
          </div>
        </div>
      </div>

      {/* Scroll cue */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-8 right-6 hidden items-center gap-3 lg:flex"
      >
        <span className="eyebrow text-[0.625rem] text-porcelain/60">Scroll</span>
        <span className="block h-10 w-px bg-porcelain/40" />
      </div>
    </section>
  );
}
