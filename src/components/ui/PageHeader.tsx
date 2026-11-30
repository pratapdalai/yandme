import Link from 'next/link';

type Crumb = { name: string; path: string };

export function PageHeader({
  eyebrow,
  title,
  lede,
  crumbs,
  align = 'left',
}: {
  eyebrow?: string;
  title: string;
  lede?: string;
  crumbs?: Crumb[];
  align?: 'left' | 'center';
}) {
  const centred = align === 'center';

  return (
    <div className="shell pb-10 pt-12 lg:pb-14 lg:pt-20">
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
        className={`${crumbs ? 'mt-8' : ''} ${
          centred ? 'mx-auto max-w-2xl text-center' : 'max-w-3xl'
        }`}
      >
        {eyebrow && <p className="eyebrow text-sienna">{eyebrow}</p>}
        <h1 className={`display-lg font-display ${eyebrow ? 'mt-4' : ''}`}>
          {title}
        </h1>
        {lede && (
          <p className="mt-5 max-w-xl text-[0.9375rem] leading-relaxed text-graphite">
            {lede}
          </p>
        )}
      </div>
    </div>
  );
}
