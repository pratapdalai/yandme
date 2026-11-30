import Link from 'next/link';

type Crumb = { name: string; path: string };

export function PageHeader({
  eyebrow,
  title,
  lede,
  crumbs,
  align = 'left',
  compact = false,
}: {
  eyebrow?: string;
  title: string;
  lede?: string;
  crumbs?: Crumb[];
  align?: 'left' | 'center';
  /** For listing pages, where the goods matter more than the headline. */
  compact?: boolean;
}) {
  const centred = align === 'center';

  return (
    <div
      className={
        compact
          ? 'shell pb-6 pt-8 lg:pb-8 lg:pt-12'
          : 'shell pb-10 pt-12 lg:pb-14 lg:pt-20'
      }
    >
      {crumbs && crumbs.length > 0 && (
        <nav aria-label="Breadcrumb" className={centred ? 'text-center' : ''}>
          <ol className="flex flex-wrap items-center gap-2 text-[0.6875rem] uppercase tracking-[0.18em] text-stone">
            <li>
              <Link href="/" className="link-sweep">
                Home
              </Link>
            </li>
            {crumbs.map((crumb, index) => (
              <li key={crumb.path} className="flex items-center gap-2">
                <span aria-hidden="true" className="text-line">
                  /
                </span>
                {index === crumbs.length - 1 ? (
                  <span aria-current="page" className="text-graphite">
                    {crumb.name}
                  </span>
                ) : (
                  <Link href={crumb.path} className="link-sweep">
                    {crumb.name}
                  </Link>
                )}
              </li>
            ))}
          </ol>
        </nav>
      )}

      <div
        className={`${crumbs ? (compact ? 'mt-5' : 'mt-8') : ''} ${
          centred ? 'mx-auto max-w-2xl text-center' : 'max-w-3xl'
        } ${compact ? 'lg:flex lg:max-w-none lg:items-end lg:justify-between lg:gap-12' : ''}`}
      >
        <div className={compact ? 'lg:shrink-0' : ''}>
          {eyebrow && <p className="eyebrow text-sienna">{eyebrow}</p>}
          <h1
            className={`font-display ${compact ? 'display-md' : 'display-lg'} ${
              eyebrow ? 'mt-3' : ''
            }`}
          >
            {title}
          </h1>
        </div>
        {lede && (
          <p
            className={`max-w-xl text-[0.9375rem] leading-relaxed text-graphite ${
              compact ? 'mt-4 lg:mt-0 lg:max-w-md lg:pb-2 lg:text-right' : 'mt-5'
            }`}
          >
            {lede}
          </p>
        )}
      </div>
    </div>
  );
}
