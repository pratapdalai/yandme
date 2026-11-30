/* Kept out of the "use server" action file: a server-action module may
 * only export async functions, so a plain constant has to live
 * somewhere both the action and the page can import it from. */

/** Lets someone see an order they placed in this browser without
 *  typing the phone number it was placed with. */
export const RECENT_ORDERS_COOKIE = 'yandme_orders';
