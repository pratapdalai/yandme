/* The database schema, split by the phases in docs/DATA-MODEL.md.
 * Later phases add files here (customers, carts, orders, payments,
 * fulfilment) and re-export them from this barrel. */

export * from './operations';
export * from './catalogue';
export * from './admin';
