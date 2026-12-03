/* How many of each repeated block the story page offers.
 *
 * In their own file because actions.ts is a 'use server' module, and
 * such a file may export ONLY async functions - a plain constant
 * beside the actions fails the build, and not the typecheck, so it
 * fails late. Both the form and the action that reads it back need
 * these numbers, so they live where either may import them. */

export const MAX_PRINCIPLES = 6;
export const MAX_MILESTONES = 8;
export const MAX_PARAGRAPHS = 8;
