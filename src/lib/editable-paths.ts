/* ==================================================================
 *  Where an editable page may point
 *  ------------------------------------------------------------------
 *  Two checks, both of which exist because a settings row is a value
 *  a page will act on, and a row is reachable by anyone who reaches
 *  the database or an admin form.
 *
 *  Pure and directive-free, so a form can warn before sending and the
 *  action can refuse on arrival. The server's answer is the one that
 *  counts; the client's is a courtesy.
 * ================================================================== */

/* Where an editable photograph is allowed to point.
 *
 * These values go straight into an <Image src>. An absolute URL there
 * breaks Next's optimiser, and - worse - would let a settings row aim
 * a page at someone else's server, so a photograph on the site could
 * be changed by anyone who got one row into the database. Only paths
 * this admin stored (/uploads/) or files shipped with the site
 * (/images/) are accepted.
 *
 * Pure and directive-free so the form can refuse a bad value before
 * sending it and the action can refuse it again on arrival. The
 * server's answer is the one that counts. */

export function isAllowedImagePath(path: string): boolean {
  if (!path) return true; // Blank is "no photograph", not a bad one.
  return /^\/(images|uploads)\/[^\s?#]*$/.test(path);
}

export const IMAGE_PATH_NOTE =
  'A photograph has to be one uploaded here, or a path under /images/.';
/* Where an editable button or link may point.
 *
 * Inside this site, always. These values go into a <Link href>, and a
 * settings row carrying an absolute URL would turn a button on the
 * shop's own home page into a link to somewhere else - which is both
 * a way to send customers off the site and a convincing place to put
 * a phishing page, since the page around it is genuine.
 *
 * Nothing legitimate needs it: everything a hero button points at -
 * a collection, the lookbook, the story - is a path on this site.
 * A protocol-relative "//evil.test" is refused too, which is why the
 * second character is checked and not only the first.
 *
 * Pure and directive-free so the form can warn before sending and the
 * action can refuse on arrival. The server's answer is the one that
 * counts. */

export function isInternalPath(path: string): boolean {
  if (!path.startsWith('/')) return false;
  if (path.startsWith('//')) return false;
  // No backslash either: some browsers treat /\evil.test as a host.
  if (path.includes('\\')) return false;
  return !/\s/.test(path);
}

export const LINK_PATH_NOTE =
  'A link has to be a path on this site, starting with a slash — /shop, for example.';
