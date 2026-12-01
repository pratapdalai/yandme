'use client';

import {
  useEffect,
  useRef,
  useState,
  type ElementType,
  type ReactNode,
} from 'react';

/* ==================================================================
 *  Reveal
 *  ------------------------------------------------------------------
 *  Fades and lifts its children as they scroll into view.
 *
 *  The important part is what happens when that goes wrong. The
 *  previous version put `opacity: 0` straight into the server HTML, so
 *  if the bundle was slow, blocked, or the observer never fired, whole
 *  sections of the site stayed blank for ever - the page looked broken
 *  rather than un-animated.
 *
 *  Now nothing hides unless JavaScript is actually running:
 *
 *    1. `.reveal` is fully visible in CSS by default.
 *    2. A one-line script in the document head adds `.js-reveal` to
 *       <html> before first paint, which is what turns the hiding on.
 *       No JS, no hiding - and because it runs before paint, there is
 *       no flash of visible content being snatched away.
 *    3. That same script sets `.reveal-all` after 1.2s, which forces
 *       everything visible regardless. A broken observer costs the
 *       animation, never the content.
 *
 *  Content above the fold should not be wrapped in this at all.
 * ================================================================== */

type RevealProps = {
  children: ReactNode;
  /** Stagger in milliseconds. */
  delay?: number;
  className?: string;
  as?: ElementType;
};

export function Reveal({
  children,
  delay = 0,
  className = '',
  as: Tag = 'div',
}: RevealProps) {
  const ref = useRef<HTMLElement | null>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    if (typeof IntersectionObserver === 'undefined') {
      setShown(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setShown(true);
            observer.disconnect();
          }
        }
      },
      { rootMargin: '0px 0px -10% 0px', threshold: 0.15 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <Tag
      ref={ref}
      className={`reveal ${shown ? 'reveal-shown' : ''} ${className}`.trim()}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </Tag>
  );
}
