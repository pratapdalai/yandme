/* The cookie name lives on its own so the edge middleware can import it
 * without pulling in the database client, which cannot run on the edge. */
export const SESSION_COOKIE = 'yandme_admin';
