/* In its own file because actions.ts is a 'use server' module, which
 * may export only async functions - a plain constant beside the
 * actions fails the build and not the typecheck, so it fails late. */

export const MAX_STORY_PARAGRAPHS = 6;
