// The only source of prices and durations. Plan names repeat across listing types with
// different meanings, so a price always needs both the type and the plan.
// Values match the plan cards on the current website.
export const PLANS = {
  job: {
    free:      { label: 'Free Listing',     price: 0,    days: 7 },
    premium30: { label: 'Standard Listing', price: 2500, days: 30, jobPosts: 5 },
    premium60: { label: 'Premium Listing',  price: 5000, days: 30, jobPosts: 10 },
  },
  company: {
    free:      { label: 'Free Listing',     price: 0,    days: 30 },
    premium30: { label: 'Standard Listing', price: 2500, days: 182, jobPosts: 5, featured: true },
    premium60: { label: 'Premium Listing',  price: 5000, days: 365, jobPosts: 10, featured: true },
  },
  talent: {
    free:      { label: 'Free Profile',     price: 0,   days: 7 },
    premium30: { label: 'Standard Profile', price: 500, days: 30 },
    premium60: { label: 'Premium Profile',  price: 900, days: 60, featured: true },
  },
};
export const CURRENCY = 'GMD';
export const LISTING_TYPES = Object.keys(PLANS);
export const PLAN_KEYS = ['free', 'premium30', 'premium60'];
export const PAID_PLANS = ['premium30', 'premium60'];

const DAY = 24 * 60 * 60 * 1000;
export const addDays = (date, days) => new Date(date.getTime() + days * DAY);
/** Start of today. The Gambia is on UTC all year, so UTC days are local days. */
export const startOfToday = (now = new Date()) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
