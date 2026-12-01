import 'server-only';

/* ==================================================================
 *  Environment check
 *  ------------------------------------------------------------------
 *  Reads the environment once, at startup, and refuses to continue if
 *  something required is missing or obviously wrong.
 *
 *  The point is WHEN the failure happens. Without this, a missing
 *  SECRETS_KEY is discovered the first time someone opens the
 *  payments settings screen, and a wrong DATABASE_URL the first time
 *  a customer loads a product page. Both become a 500 for a real
 *  person doing a real thing. Here they become a startup error that
 *  nobody but the deployer ever sees.
 *
 *  Written by hand rather than with zod because this file has to run
 *  before anything else and should carry no dependencies. The order
 *  actions will use zod; this is the bootstrap.
 *
 *  Nothing here is ever logged. Problems are reported by NAME only -
 *  "SECRETS_KEY is not 64 hex characters", never the value.
 * ================================================================== */

type Problem = string;

const problems: Problem[] = [];
const warnings: Problem[] = [];

const isProduction = process.env.NODE_ENV === 'production';
const read = (name: string) => process.env[name]?.trim() ?? '';

/* ---- database ---------------------------------------------------- */

const databaseUrl = read('DATABASE_URL');
const hasSplitDbVars =
  read('DB_HOST') && read('DB_NAME') && read('DB_USER');

if (!databaseUrl && !hasSplitDbVars) {
  problems.push(
    'No database configuration. Set DATABASE_URL ' +
      '(mysql://user:password@host:3306/database), or DB_HOST, DB_PORT, ' +
      'DB_NAME, DB_USER and DB_PASSWORD.',
  );
} else if (databaseUrl) {
  try {
    const parsed = new URL(databaseUrl);
    if (!parsed.pathname.replace(/^\//, '')) {
      problems.push('DATABASE_URL has no database name after the host.');
    }
    if (!/^mysql:?$/.test(parsed.protocol.replace(':', '') + ':')) {
      warnings.push(
        `DATABASE_URL protocol is "${parsed.protocol.replace(':', '')}", expected "mysql".`,
      );
    }
  } catch {
    problems.push(
      'DATABASE_URL is not a valid URL. Expected ' +
        'mysql://user:password@host:port/database',
    );
  }
}

/* ---- secrets ----------------------------------------------------- */

const secretsKey = read('SECRETS_KEY');
if (secretsKey) {
  /* Mirrors the parsing in secret-box.ts exactly: hex OR base64, and
   * what matters is that it decodes to 32 bytes.
   *
   * An earlier version of this check demanded 64 hex characters. The
   * real keys are 44-character base64, so it would have refused to
   * start the production site while holding a perfectly good key. A
   * validator that is stricter than the thing it validates is not a
   * safety net, it is an outage - so this decodes the value the same
   * way the consumer does rather than guessing at its shape. */
  const bytes = /^[0-9a-f]{64}$/i.test(secretsKey)
    ? Buffer.from(secretsKey, 'hex')
    : Buffer.from(secretsKey, 'base64');

  if (bytes.length !== 32) {
    problems.push(
      `SECRETS_KEY must decode to 32 bytes; this one is ${bytes.length}. ` +
        'Generate a new one with: openssl rand -base64 32',
    );
  }
}
if (!secretsKey && isProduction) {
  warnings.push(
    'SECRETS_KEY is not set. Payment credentials cannot be saved from ' +
      'the admin settings screen until it is.',
  );
}

for (const name of ['REVALIDATE_SECRET', 'MAINTENANCE_SECRET'] as const) {
  const value = read(name);
  if (value && value.length < 16) {
    problems.push(`${name} is too short; use at least 16 characters.`);
  }
  if (!value && isProduction) {
    warnings.push(
      `${name} is not set, so the endpoint it protects is disabled.`,
    );
  }
}

/* ---- site url ---------------------------------------------------- */

const siteUrl = read('NEXT_PUBLIC_SITE_URL');
if (siteUrl) {
  try {
    const parsed = new URL(siteUrl);

    /* `next start` sets NODE_ENV=production even on a laptop, so
     * "is it production?" is not the same question as "is it on the
     * internet?". Demanding https of a localhost build would stop
     * anyone running a production build to test one - which is
     * exactly what this check was caught doing. */
    const isLocal =
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname === '[::1]' ||
      parsed.hostname.endsWith('.local');

    if (isProduction && !isLocal && parsed.protocol !== 'https:') {
      problems.push(
        'NEXT_PUBLIC_SITE_URL must use https when the site is public.',
      );
    }
  } catch {
    problems.push('NEXT_PUBLIC_SITE_URL is not a valid absolute URL.');
  }
} else if (isProduction) {
  warnings.push(
    'NEXT_PUBLIC_SITE_URL is not set; canonical URLs and the sitemap ' +
      'will fall back to the value in src/config/site.ts.',
  );
}

/* ---- uploads ----------------------------------------------------- */

if (isProduction && !read('UPLOAD_DIR')) {
  warnings.push(
    'UPLOAD_DIR is not set. Image uploads from the admin panel will be ' +
      'refused until it points at a writable directory outside the ' +
      'deployment folder.',
  );
}

/* ---- razorpay ---------------------------------------------------- */

const razorpayId = read('RAZORPAY_KEY_ID');
const razorpaySecret = read('RAZORPAY_KEY_SECRET');
if (Boolean(razorpayId) !== Boolean(razorpaySecret)) {
  problems.push(
    'RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET must be set together.',
  );
}

/* ---- report ------------------------------------------------------ */

if (warnings.length) {
  console.warn(
    `[env] ${warnings.length} warning(s):\n` +
      warnings.map((w) => `  - ${w}`).join('\n'),
  );
}

if (problems.length) {
  const message =
    `Environment is not usable (${problems.length} problem(s)):\n` +
    problems.map((p) => `  - ${p}`).join('\n');

  /* Fail loudly in production. In development, warn and keep going:
   * stopping the dev server because Razorpay is half-configured would
   * make the project hostile to work on, and the real failure is still
   * reported at the point of use. */
  if (isProduction) throw new Error(message);
  console.warn(`[env] ${message}`);
}

export const envChecked = true;
