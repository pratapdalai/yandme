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
        <ul className="grid grid-cols-2 gap-x-6 gap-y-6 py-7 lg:grid-cols-4">
          {site.trustPoints.map((point) => {
            const Icon = ICONS[point.icon as keyof typeof ICONS] ?? ShieldIcon;
            return (
              <li key={point.title} className="flex items-start gap-3">
                <Icon className="mt-0.5 h-[1.1rem] w-[1.1rem] shrink-0 text-sienna" />
                <span>
                  <span className="block text-[0.8125rem] leading-tight text-ink">
                    {point.title}
                  </span>
                  <span className="mt-1 block text-[0.75rem] leading-tight text-stone">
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
