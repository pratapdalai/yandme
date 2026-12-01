const PHRASES = [
  'Cut in small batches',
  'Hand-finished in India',
  'Free shipping over ₹3,000',
  'Order on WhatsApp',
  'Made to order, in your size',
  '7-day easy returns',
];

function Track({ hidden = false }: { hidden?: boolean }) {
  return (
    <div className="marquee-track" aria-hidden={hidden ? true : undefined}>
      {PHRASES.map((phrase) => (
        <span
          key={phrase}
          className="eyebrow flex items-center gap-[3.5rem] whitespace-nowrap text-[0.8125rem] text-porcelain/70"
        >
          {phrase}
          <span aria-hidden="true" className="text-porcelain/30">
            &#9671;
          </span>
        </span>
      ))}
    </div>
  );
}

/** Slow ticker of service promises. Purely decorative repetition. */
export function Marquee() {
  return (
    <div className="flex overflow-hidden border-y border-graphite/40 bg-ink py-3.5">
      <Track />
      <Track hidden />
    </div>
  );
}
