import Link from 'next/link';
import { ArrowRightIcon } from '@/components/ui/Icons';
import { Reveal } from '@/components/ui/Reveal';

type SectionHeadingProps = {
  eyebrow?: string;
  title: string;
  /** Short standfirst under the title. */
  lede?: string;
  /** Optional link rendered at the end of the row on desktop. */
  action?: { label: string; href: string };
  /** `h2` by default - keep the document outline honest. */
  as?: 'h1' | 'h2' | 'h3';
  align?: 'left' | 'center';
  className?: string;
};

const isExternal = (href: string) => /^https?:\/\//.test(href);

export function SectionHeading({
  eyebrow,
  title,
  lede,
  action,
  as: Tag = 'h2',
  align = 'left',
  className = '',
}: SectionHeadingProps) {
  const centred = align === 'center';

  return (
    <Reveal
      className={`flex flex-col gap-6 ${
        centred
          ? 'items-center text-center'
          : 'md:flex-row md:items-end md:justify-between'
      } ${className}`}
    >
      <div className={centred ? 'max-w-2xl' : 'max-w-2xl'}>
        {eyebrow && <p className="eyebrow text-sienna">{eyebrow}</p>}
        <Tag className={`display-md ${eyebrow ? 'mt-4' : ''}`}>{title}</Tag>
        {lede && (
          <p className="mt-4 max-w-xl text-[0.9375rem] leading-relaxed text-graphite">
            {lede}
          </p>
        )}
      </div>

      {action &&
        (isExternal(action.href) ? (
          <a
            href={action.href}
            target="_blank"
            rel="noopener noreferrer"
            className="eyebrow link-sweep inline-flex shrink-0 items-center gap-2 text-ink"
          >
            {action.label}
            <ArrowRightIcon className="h-3.5 w-3.5" />
          </a>
        ) : (
          <Link
            href={action.href}
            className="eyebrow link-sweep inline-flex shrink-0 items-center gap-2 text-ink"
          >
            {action.label}
            <ArrowRightIcon className="h-3.5 w-3.5" />
          </Link>
        ))}
    </Reveal>
  );
}
