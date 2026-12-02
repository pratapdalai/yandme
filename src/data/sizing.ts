/* ==================================================================
 *  Sizing
 *  ------------------------------------------------------------------
 *  Body measurements, in inches, and how to take them.
 *
 *  These are BODY measurements, not garment measurements - the ease is
 *  built into each piece and each product page says whether that style
 *  runs close or relaxed.
 *
 *  Moved out of the size guide page because the product page now opens
 *  the same guide in a drawer. Two copies of a size chart is the kind
 *  of duplication that goes unnoticed until one of them is corrected.
 * ================================================================== */

export type SizeRow = {
  size: string;
  bust: string;
  waist: string;
  hip: string;
};

export const SIZE_ROWS: SizeRow[] = [
  { size: 'XS', bust: '32', waist: '26', hip: '35' },
  { size: 'S', bust: '34', waist: '28', hip: '37' },
  { size: 'M', bust: '36', waist: '30', hip: '39' },
  { size: 'L', bust: '38', waist: '32', hip: '41' },
  { size: 'XL', bust: '40.5', waist: '34.5', hip: '43.5' },
  { size: 'XXL', bust: '43', waist: '37', hip: '46' },
];

export const HOW_TO_MEASURE = [
  {
    title: 'Bust',
    body: 'Around the fullest part, tape level all the way round, arms down.',
  },
  {
    title: 'Waist',
    body: 'The narrowest part of your torso, usually just above the navel. Do not pull the tape tight.',
  },
  {
    title: 'Hip',
    body: 'Around the fullest part of your hips and seat, roughly 20 cm below the waist.',
  },
];
