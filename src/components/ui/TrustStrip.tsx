import {
  ReturnIcon,
  ScissorsIcon,
  ShieldIcon,
  TruckIcon,
} from '@/components/ui/Icons';

const POINTS = [
  {
    Icon: TruckIcon,
    title: 'Free shipping over \u20B93,000',
    body: 'Across India, dispatched in 3\u20135 days',
  },
  {
    Icon: ReturnIcon,
    title: '7-day easy returns',
    body: 'Unworn, tags intact, picked up from you',
  },
  {
    Icon: ShieldIcon,
    title: 'Secure payment',
    body: 'UPI, cards and net banking',
  },
  {
    Icon: ScissorsIcon,
    title: 'Made in small batches',
    body: 'Cut and finished at our studio',
  },
];

/**
 * The four things a first-time buyer needs to know before they will
 * part with money. Deliberately plain and close to the goods, not
 * buried in the footer.
 */
export function TrustStrip({ className = '' }: { className?: string }) {
  return (
    <section
      aria-label="Shopping with us"
      className={`border-y border-line/70 bg-bone/40 ${className}`}
    >
      <div className="shell">
        <ul className="grid grid-cols-2 gap-x-6 gap-y-6 py-7 lg:grid-cols-4">
          {POINTS.map(({ Icon, title, body }) => (
            <li key={title} className="flex items-start gap-3">
              <Icon className="mt-0.5 h-[1.1rem] w-[1.1rem] shrink-0 text-sienna" />
              <span>
                <span className="block text-[0.8125rem] leading-tight text-ink">
                  {title}
                </span>
                <span className="mt-1 block text-[0.75rem] leading-tight text-stone">
                  {body}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
