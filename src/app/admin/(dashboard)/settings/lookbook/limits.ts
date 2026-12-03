/* In their own file because actions.ts is a 'use server' module, which
 * may export only async functions - a plain constant beside the
 * actions fails the build and not the typecheck, so it fails late. */

/** Plates the form offers. The grid computes its own spans, so any
 *  number works; this is only how many boxes are drawn. */
export const MAX_PLATES = 14;

/** Tiles in the Instagram strip. Six fills the row on a desktop. */
export const MAX_TILES = 6;

export const MAX_CREDITS = 6;
