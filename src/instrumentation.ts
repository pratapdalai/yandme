/**
 * Runs once when the server starts, before it serves anything.
 *
 * Next calls `register` on boot. The only thing happening here is the
 * environment check, so a missing or malformed setting is a startup
 * failure the deployer sees immediately rather than a 500 a customer
 * meets halfway through checkout.
 */
export async function register() {
  // The edge runtime has no access to most of the environment and
  // cannot throw usefully at boot; the Node server is the one that
  // matters and it starts first.
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;

  await import('@/lib/env');
}
