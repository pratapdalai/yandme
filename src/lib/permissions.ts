import type { SessionUser } from '@/lib/admin-session';

/* ==================================================================
 *  Who may do what
 *  ------------------------------------------------------------------
 *  There is ONE sign-in screen for everyone. Two screens against the
 *  same credential store would not add any security - an attacker
 *  posts to whichever endpoint they like - but it would double the
 *  login code, double the places a mistake can hide, and leave staff
 *  wondering which door is theirs.
 *
 *  What does matter is that the two roles can do different things,
 *  which is what this file is for.
 *
 *    staff  - runs the shop day to day: orders, stock, photographs,
 *             enquiries.
 *    owner  - everything staff can do, plus the decisions that cost
 *             money or change who has access: prices, publishing,
 *             adding pieces, cancelling orders, and the team itself.
 * ================================================================== */

export const PERMISSIONS = [
  'order:update',
  'order:cancel',
  'product:stock',
  'product:price',
  'product:publish',
  /* Creating a piece sets its price and its GST rate, and those are
   * snapshotted onto every order line it ever appears on. That makes
   * it an owner's decision even though a new piece starts as a draft
   * nobody can buy. */
  'product:create',
  'product:images',
  'enquiry:handle',
  'team:manage',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const STAFF: Permission[] = [
  'order:update',
  'product:stock',
  'product:images',
  'enquiry:handle',
];

const BY_ROLE: Record<SessionUser['role'], readonly Permission[]> = {
  // Listed explicitly rather than "everything", so adding a new
  // permission never silently grants it to anyone.
  owner: PERMISSIONS,
  staff: STAFF,
};

export function can(
  user: Pick<SessionUser, 'role'> | null | undefined,
  permission: Permission,
): boolean {
  if (!user) return false;
  return BY_ROLE[user.role]?.includes(permission) ?? false;
}

/** A short line to show a member of staff when a control is hidden. */
export const OWNER_ONLY_NOTE = 'Only an owner can change this.';

export const ROLE_LABEL: Record<SessionUser['role'], string> = {
  owner: 'Owner',
  staff: 'Staff',
};

export const ROLE_DESCRIPTION: Record<SessionUser['role'], string> = {
  owner:
    'Full access, including prices, publishing, cancelling orders and managing the team.',
  staff:
    'Day-to-day running: order status, stock counts, photographs and enquiries.',
};
