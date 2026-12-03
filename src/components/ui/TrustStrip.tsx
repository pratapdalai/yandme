import {
  ReturnIcon,
  ScissorsIcon,
  ShieldIcon,
  TruckIcon,
} from '@/components/ui/Icons';
import { site } from '@/config/site';

/** A fixed set, so config can never ask for an icon that does not exist. */
const ICONS = {
  truck: TruckIcon,
  return: ReturnIcon,
  shield: ShieldIcon,
  scissors: ScissorsIcon,
} as const;

/**
 * The things a first-time buyer needs to know before parting with
 * money. The words live in src/config/site.ts.
 */
export function TrustStrip({ className = '' }: { className?: string }) {
  return (
    <section
      aria-label="Shopping with us"
      className={`border-y border-line/70 bg-bone/40 ${className}`}
    >
      <div className="shell">
        {/* One per row below 420px.
         *
         * Two columns on a 360px phone leaves about 150px for a title
         * and a line of body copy, and every one of the four wrapped
         * into three or four ragged lines. A single column there is
         * taller and reads in one pass. */}
        <ul className="grid grid-cols-1 gap-x-6 gap-y-6 py-7 min-[420px]:grid-cols-2 lg:grid-cols-4">
          {site.trustPoints.map((point) => {
            const Icon = ICONS[point.icon as keyof typeof ICONS] ?? ShieldIcon;
            return (
              <li key={point.title} className="flex items-start gap-3">
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-sienna" />
                <span>
                  <span className="block text-[0.875rem] leading-snug text-ink">
                    {point.title}
                  </span>
                  <span className="mt-1 block text-[0.8125rem] leading-snug text-stone">
                    {point.body}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
