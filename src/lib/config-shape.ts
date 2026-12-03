/* ==================================================================
 *  Reconciling stored configuration against its defaults
 *  ------------------------------------------------------------------
 *  src/config/site.ts defines the shape of everything a shopkeeper can
 *  edit, by being the default value for it. Rows in the `settings`
 *  table override those defaults - and a row is just JSON, written by
 *  an older version of a form, or by hand in phpMyAdmin, or by a
 *  version of this site that had a different idea of the shape.
 *
 *  This is the one function that decides what of a stored value is
 *  usable. It is pure and has no database import on purpose, so it can
 *  be tested directly rather than only through a page that renders it.
 * ================================================================== */

/**
 * Merge a stored value onto the default that defines its shape.
 *
 * The contract, which the whole configurable-site idea rests on:
 *
 *   - a string must be a non-empty string, or the default stands. A
 *     blank heading is nearly always a mistake rather than an
 *     intention, and a default reads better than a gap.
 *   - a number must be finite and not negative. Prices, thresholds and
 *     counts are the only numbers here and none of them may be below
 *     zero.
 *   - an array must be an array, and each item is reconciled against
 *     the FIRST default item, which acts as the template. An empty
 *     stored array is kept: "no announcements" is a thing to want.
 *   - an object is walked key by key, driven by the DEFAULT's keys.
 *     A stored object carrying extra or renamed fields cannot smuggle
 *     them through.
 *
 * It merges rather than rejecting. One bad value costs that value, not
 * the page around it, and adding a field to a shape does not discard
 * what someone already wrote into the fields beside it.
 */
/**
 * The same shape, emptied: strings blank, numbers zero, lists empty.
 *
 * Used as the template for items in a list, so an item keeps the
 * shape of the default without inheriting its words.
 */
function blankLike<T>(template: T): T {
  if (typeof template === 'string') return '' as T;
  if (typeof template === 'number') return 0 as T;
  if (typeof template === 'boolean') return false as T;
  if (Array.isArray(template)) return [] as T;
  if (template !== null && typeof template === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, inner] of Object.entries(template)) {
      out[key] = blankLike(inner);
    }
    return out as T;
  }
  return template;
}

export function reconcile<T>(fallback: T, value: unknown): T {
  if (typeof fallback === 'string') {
    return (typeof value === 'string' && value.trim() ? value : fallback) as T;
  }

  if (typeof fallback === 'number') {
    return (
      typeof value === 'number' && Number.isFinite(value) && value >= 0
        ? value
        : fallback
    ) as T;
  }

  if (typeof fallback === 'boolean') {
    return (typeof value === 'boolean' ? value : fallback) as T;
  }

  if (Array.isArray(fallback)) {
    if (!Array.isArray(value)) return fallback;
    const template = fallback[0];
    /* An empty default gives nothing to check items against, so the
     * stored list is taken as it stands. */
    if (template === undefined) return value as T;

    /* Items are reconciled against the first default's SHAPE, with
     * its content emptied out. Using the first item's values as the
     * fallback for every other item is quietly wrong: a lookbook
     * plate saved with no product link would inherit plate one's
     * link and send customers to the wrong dress, and a plate missing
     * its title would display plate one's title. An item in a list
     * has no business borrowing another item's content - the shape is
     * all the template is for. */
    const shape = blankLike(template);
    return value.map((item) => reconcile(shape, item)) as T;
  }

  if (fallback !== null && typeof fallback === 'object') {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
      return fallback;
    }
    const stored = value as Record<string, unknown>;
    const merged: Record<string, unknown> = {};
    for (const [key, inner] of Object.entries(fallback)) {
      merged[key] = reconcile(inner, stored[key]);
    }
    return merged as T;
  }

  return fallback;
}
