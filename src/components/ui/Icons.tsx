/* Inline SVG icons - no icon library, no extra request. */

export type IconProps = {
  className?: string;
  /** Icons are decorative by default; pass a label to expose one. */
  label?: string;
};

function svgProps({ className, label }: IconProps) {
  return {
    className,
    viewBox: '0 0 24 24',
    fill: 'none' as const,
    stroke: 'currentColor',
    strokeWidth: 1.25,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': label ? undefined : (true as const),
    role: label ? ('img' as const) : undefined,
    'aria-label': label,
    focusable: 'false' as const,
  };
}

export function MenuIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M3 7h18M3 12h18M3 17h18" />
    </svg>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M5 5l14 14M19 5L5 19" />
    </svg>
  );
}

export function ArrowRightIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M4 12h15M13 6l6 6-6 6" />
    </svg>
  );
}

export function ArrowLeftIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M20 12H5M11 6l-6 6 6 6" />
    </svg>
  );
}

export function ChevronDownIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M6 9.5l6 6 6-6" />
    </svg>
  );
}

export function PlusIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

/**
 * A plus that loses its upright stroke when its <details> is open.
 *
 * Not the PlusIcon rotated 45 degrees, which is what the accordions and
 * the filter groups were doing. A rotated plus is a cross, and a cross
 * on an open panel reads as "remove this", not "collapse this" - two
 * different promises, and only one of them is kept.
 *
 * Driven by the `group-open` state of the <details> it sits in, so it
 * needs no JavaScript and is right before hydration.
 */
export function PlusMinusIcon({ className = '' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 14 14"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
    >
      <path d="M1 7h12" />
      <path
        d="M7 1v12"
        className="origin-center scale-y-100 transition-transform duration-300 ease-[var(--ease-luxe)] group-open:scale-y-0"
      />
    </svg>
  );
}

export function FilterIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M3 6h18M7 12h10M10 18h4" />
    </svg>
  );
}

export function BagIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M4.5 7.5h15l-1.1 12.2a1.5 1.5 0 01-1.5 1.3H7.1a1.5 1.5 0 01-1.5-1.3z" />
      <path d="M8.75 10V6.75a3.25 3.25 0 016.5 0V10" />
    </svg>
  );
}

export function HeartIcon({ filled = false, ...props }: IconProps & { filled?: boolean }) {
  return (
    <svg {...svgProps(props)} fill={filled ? 'currentColor' : 'none'}>
      <path d="M12 20.25s-7.5-4.6-7.5-9.75a4.25 4.25 0 017.5-2.76A4.25 4.25 0 0119.5 10.5c0 5.15-7.5 9.75-7.5 9.75z" />
    </svg>
  );
}

export function SearchIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.5 4.5" />
    </svg>
  );
}

export function TruckIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M2.75 6.5h10.5v9H2.75z" />
      <path d="M13.25 9.5h3.6l2.4 2.8v3.2h-6z" />
      <circle cx="6.75" cy="17.5" r="1.75" />
      <circle cx="16.75" cy="17.5" r="1.75" />
    </svg>
  );
}

export function ReturnIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M4 9h11a4.5 4.5 0 010 9H9" />
      <path d="M7.5 5.5L4 9l3.5 3.5" />
    </svg>
  );
}

export function ShieldIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M12 3l7 2.8v5.2c0 4.3-2.9 8.1-7 9.2-4.1-1.1-7-4.9-7-9.2V5.8z" />
      <path d="M9 12l2 2 4-4.5" />
    </svg>
  );
}

export function ScissorsIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <circle cx="6" cy="6.5" r="2.5" />
      <circle cx="6" cy="17.5" r="2.5" />
      <path d="M8.2 7.9L19 17M8.2 16.1L19 7" />
    </svg>
  );
}

export function MailIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <rect x="2.75" y="5" width="18.5" height="14" rx="1.5" />
      <path d="M3.5 6.5l8.5 6.5 8.5-6.5" />
    </svg>
  );
}

export function PinIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  );
}

export function CheckIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M4.5 12.5l5 5 10-11" />
    </svg>
  );
}

/* Brand marks need a fill, not a stroke. */

export function InstagramIcon({ className, label }: IconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.25}
      strokeLinecap="round"
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
      aria-label={label}
      focusable="false"
    >
      <rect x="3.25" y="3.25" width="17.5" height="17.5" rx="5" />
      <circle cx="12" cy="12" r="4.1" />
      <circle cx="17.2" cy="6.8" r="1.05" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function WhatsAppIcon({ className, label }: IconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
      aria-label={label}
      focusable="false"
    >
      <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.95 1.17-.17.2-.35.22-.65.07-.3-.15-1.13-.42-2.15-1.33-.8-.71-1.33-1.59-1.49-1.89-.15-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.48-.5-.66-.51h-.56c-.2 0-.52.07-.79.37-.27.3-1.04 1.01-1.04 2.47s1.06 2.87 1.21 3.07c.15.2 2.09 3.2 5.07 4.37.71.3 1.26.48 1.69.62.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.69.25-1.28.17-1.41-.07-.12-.27-.2-.57-.35z" />
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.46 1.32 4.96L2 22l5.25-1.38a9.87 9.87 0 004.78 1.22h.01c5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm0 18.13c-1.5 0-2.98-.4-4.26-1.16l-.31-.18-3.17.83.85-3.09-.2-.32a8.21 8.21 0 01-1.26-4.36c0-4.54 3.7-8.23 8.24-8.23 2.2 0 4.27.86 5.82 2.41a8.18 8.18 0 012.41 5.83c0 4.54-3.7 8.23-8.12 8.23z" />
    </svg>
  );
}
