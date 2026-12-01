/* ==================================================================
 *  Content Security Policy
 *  ------------------------------------------------------------------
 *  CSP tells the browser which code it is allowed to run. Its value is
 *  that if anything ever manages to inject a <script> into a page -
 *  through a product description, a customer's name, a dependency
 *  gone bad - the browser refuses to execute it. It is the backstop
 *  for the class of bug you cannot prove you do not have.
 *
 *  Built per request because of the nonce: a random value minted for
 *  this response, written into the header and onto the script tags we
 *  legitimately emit. An injected script cannot guess it, so it does
 *  not run. That is what lets us refuse 'unsafe-inline' for scripts,
 *  which is the single most useful line in the whole policy.
 *
 *  Deliberate exceptions, each with its reason:
 *
 *  - style-src allows 'unsafe-inline'. React writes inline styles for
 *    things like animation delays, and Next inlines critical CSS.
 *    There is no nonce path for those. An injected *style* can deface
 *    a page but cannot execute, so this is a far smaller hole than
 *    the script one, and closing it would mean rewriting the design
 *    system to remove every style attribute.
 *
 *  - script-src allows 'unsafe-eval' in development only. Turbopack's
 *    hot reloading needs it. Production never gets it.
 *
 *  - img-src allows data: and blob:, which next/image uses for
 *    placeholders and the upload preview uses for a chosen file.
 *
 *  Everything else is 'self'. There is no analytics, no font CDN and
 *  no third-party script on this site, so there is nothing else to
 *  allow - which is exactly why a strict policy is affordable here.
 * ================================================================== */

export function buildCsp(
  nonce: string,
  isDev: boolean,
  enforcing: boolean,
): string {
  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],

    /* 'strict-dynamic' lets a script we trusted by nonce load the
     * chunks it needs, without us listing every chunk URL. Browsers
     * that understand it ignore the host allow-list after it; older
     * ones fall back to 'self'. */
    'script-src': [
      "'self'",
      `'nonce-${nonce}'`,
      "'strict-dynamic'",
      ...(isDev ? ["'unsafe-eval'"] : []),
    ],

    // See the note above: styles cannot carry a nonce here.
    'style-src': ["'self'", "'unsafe-inline'"],

    'img-src': ["'self'", 'data:', 'blob:'],
    'font-src': ["'self'"],

    // The search-suggest fetch, and nothing else leaves the origin.
    'connect-src': ["'self'", ...(isDev ? ['ws:', 'wss:'] : [])],

    'media-src': ["'self'"],
    'object-src': ["'none'"],

    // Nobody may frame this site: clickjacking, handled properly
    // rather than with the legacy X-Frame-Options alone.
    'frame-ancestors': ["'none'"],
    'frame-src': ["'none'"],

    // A <base> tag injected into the page cannot re-point relative
    // URLs at an attacker's host.
    'base-uri': ["'self'"],

    // Forms can only post back to us, so a stolen address field
    // cannot be redirected somewhere else.
    'form-action': ["'self'"],

    'worker-src': ["'self'", 'blob:'],
    'manifest-src': ["'self'"],
  };

  /* Only meaningful over https, and it breaks local http development.
   *
   * Also only meaningful in an ENFORCED policy: a browser ignores it
   * in report-only mode and logs a console warning saying so, which
   * Lighthouse then counts against the site. Emitting a directive we
   * know will be ignored is noise. */
  if (!isDev && enforcing) directives['upgrade-insecure-requests'] = [];

  return Object.entries(directives)
    .map(([key, values]) => (values.length ? `${key} ${values.join(' ')}` : key))
    .join('; ');
}

/* ------------------------------------------------------------------
 *  Static headers
 *  ------------------------------------------------------------------
 *  These do not vary per request, so they could live in next.config.
 *  They are here so that everything a browser is told about security
 *  is in one file and can be read as a single policy.
 * ------------------------------------------------------------------ */

export const STATIC_SECURITY_HEADERS: Record<string, string> = {
  /* Two years, subdomains included, and eligible for the preload list.
   *
   * READ THIS BEFORE DEPLOYING: once a browser has seen this header it
   * refuses plain http to this domain and every subdomain for two
   * years, and that cannot be undone by removing the header. Only ship
   * it when https works on the apex AND on every subdomain you use.
   * Submitting to the preload list at hstspreload.org is a further,
   * even harder to reverse step - do that only when you are sure. */
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',

  /* Stops the browser second-guessing a Content-Type, which is how a
   * harmless-looking upload gets executed as script. */
  'X-Content-Type-Options': 'nosniff',

  /* Send the full URL within our own site, only the origin to others,
   * and nothing at all when leaving https for http. */
  'Referrer-Policy': 'strict-origin-when-cross-origin',

  /* Superseded by frame-ancestors above, kept for older browsers. */
  'X-Frame-Options': 'DENY',

  /* Features this site never uses. Denying them means an injected
   * script cannot ask for the camera either. */
  'Permissions-Policy':
    'camera=(), microphone=(), geolocation=(), payment=(), usb=(), ' +
    'magnetometer=(), browsing-topics=()',

  /* Isolates this page from anything it opens or that opens it, so a
   * popup cannot reach back into our window object. */
  'Cross-Origin-Opener-Policy': 'same-origin',

  'X-DNS-Prefetch-Control': 'off',
};
