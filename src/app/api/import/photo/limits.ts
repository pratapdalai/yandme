/* ==================================================================
 *  Constants for the import route
 *  ------------------------------------------------------------------
 *  Its own file because a route module may export only the names
 *  Next.js recognises - the HTTP verbs, `runtime`, `dynamic` and a
 *  short list besides. An extra export type-checks perfectly and then
 *  fails the BUILD, which is the worst place to find out. The same
 *  reason the admin's `use server` files keep their constants beside
 *  them rather than in them.
 * ================================================================== */

/**
 * Shortest IMPORT_SECRET the endpoint will open for.
 *
 * The endpoint is rate limited, so this is not really about brute
 * force over the wire - it is about the kind of secret a person types
 * when they are in a hurry. "import123" protecting a write endpoint is
 * worse than no endpoint, and refusing it is the only way to say so at
 * the moment it would matter.
 */
export const MIN_SECRET_LENGTH = 24;
