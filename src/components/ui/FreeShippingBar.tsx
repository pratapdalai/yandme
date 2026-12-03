import { formatPrice } from '@/lib/format';

/* ==================================================================
 *  FreeShippingBar
 *  ------------------------------------------------------------------
 *  How far off free shipping the bag is, as a sentence and a rule.
 *
 *  Written twice: once in the bag page and, now the mini bag lists
 *  the whole bag rather than the one piece just added, it belongs
 *  there too. The second copy would have had to be a different
 *  colour, which is the point at which two copies become one
 *  component - the bag page is ivory and the mini bag is emerald, so
 *  the ivory version's bg-line track and bg-sienna fill are
 *  invisible and illegible respectively on the other one.
 *
 *  So the colours are read from the enclosing Section's --surface-*
 *  variables rather than named: sienna on a fill of ivory line, gold
 *  on a fill of emerald line. Same component, both surfaces, which
 *  is the rule the whole palette is built on.
 *
 *  aria-live, because the number changes underneath someone who has
 *  just changed a quantity and the change is the whole message.
 * ================================================================== */

export function FreeShippingBar({
  subtotalPaise,
  shortfallPaise,
  className = '',
}: {
  subtotalPaise: number;
  /** 0 once the threshold is met. */
  shortfallPaise: number;
  className?: string;
}) {
  /* Derived rather than passed: the threshold is wherever the bag has
   * got to plus whatever is still owed, so this cannot disagree with
   * the shortfall it is drawn from. */
  const threshold = subtotalPaise + shortfallPaise;
  const progress =
    threshold > 0
      ? Math.min(100, Math.round((subtotalPaise / threshold) * 100))
      : 100;

  return (
    <div className={className} aria-live="polite">
      <p className="surface-text text-[0.8125rem]">
        {shortfallPaise > 0 ? (
          <>
            Add{' '}
            <strong className="surface-accent font-normal">
              {formatPrice(shortfallPaise)}
            </strong>{' '}
            more for free shipping.
          </>
        ) : (
          'You have free shipping.'
        )}
      </p>
      {/* The track is faint, so the filled part is the part you see. */}
      <div
        className="mt-2.5 h-[3px] w-full"
        style={{
          backgroundColor:
            'color-mix(in srgb, var(--surface-line, var(--color-line)) 60%, transparent)',
        }}
        role="progressbar"
        aria-valuenow={progress}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Progress towards free shipping"
      >
        <div
          className="h-full transition-[width] duration-500 ease-[var(--ease-luxe)]"
          style={{
            width: `${progress}%`,
            backgroundColor: 'var(--surface-accent, var(--color-sienna))',
          }}
        />
      </div>
    </div>
  );
}
