// Saved jobs: /api/saved-jobs
import { del, enc, get, post } from './http.js';

export const list = () => get('/saved-jobs');
export const add = (slugs) => post('/saved-jobs', { slugs });
export const remove = (slug) => del(`/saved-jobs/${enc(slug)}`);
