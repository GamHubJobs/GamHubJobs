// Formatting helpers. API calls live in services/.
export { query } from './services/http.js';
// Dates are stored as UTC days, and The Gambia is on UTC.
export const date = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '');
export const money = (n, currency = 'GMD') => (n ? `${currency} ${n.toLocaleString('en-GB')}` : 'Free');
