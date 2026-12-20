// Talent profiles: /api/talent
import { del, enc, get, patch, put, query } from './http.js';

export const list = (params) => get(`/talent${query(params)}`);
export const bySlug = (slug) => get(`/talent/${enc(slug)}`);
export const mine = () => get('/talent/mine');
export const save = (data) => put('/talent/mine', data);
export const setVisibility = (data) => patch('/talent/mine/visibility', data);
export const remove = () => del('/talent/mine');
