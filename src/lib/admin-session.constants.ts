/* The cookie name lives on its own so the edge middleware can import it
 * without pulling in the database client, which cannot run on the edge. */
export const SESSION_COOKIE = 'yandme_admin';

/**
 * The half-finished login: password accepted, six-digit code still
 * wanted.
 *
 * A SEPARATE cookie, not the session one. The proxy runs on the edge
 * and cannot reach the database, so it can only see whether a cookie
 * exists - if a pending login used the session cookie, the proxy
 * would wave it through to /admin, the dashboard would reject it and
 * bounce back to /admin/login, and the proxy would send it to /admin
 * again. An infinite redirect, from one name being asked to mean two
 * things.
 */
export const PENDING_COOKIE = 'yandme_admin_pending';
