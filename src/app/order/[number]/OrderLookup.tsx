import { PageHeader } from '@/components/ui/PageHeader';

/**
 * Shown when someone opens an order they cannot yet prove is theirs.
 *
 * Deliberately says nothing about the order - not even whether that
 * number exists - until the mobile number on it is given. Order numbers
 * are sequential, and therefore guessable.
 */
export function OrderLookup({
  orderNumber,
  wrong,
}: {
  orderNumber: string;
  wrong: boolean;
}) {
  return (
    <>
      <PageHeader eyebrow="Order" title="Find your order" compact />
      <div className="shell pb-24">
        <form method="get" className="max-w-sm">
          <p className="text-[0.875rem] leading-relaxed text-graphite">
            Enter the mobile number used for order{' '}
            <strong className="font-normal">{orderNumber}</strong>.
          </p>

          <div className="mt-6">
            <label htmlFor="phone" className="field-label">
              Mobile number
            </label>
            <input
              id="phone"
              name="phone"
              type="tel"
              inputMode="tel"
              required
              autoComplete="tel"
              placeholder="98765 43210"
              className="field"
            />
          </div>

          {wrong && (
            <p role="alert" className="mt-3 text-[0.8125rem] text-[#b4432c]">
              That number does not match this order.
            </p>
          )}

          <button type="submit" className="btn btn-solid mt-6 w-full">
            View order
          </button>
        </form>
      </div>
    </>
  );
}
