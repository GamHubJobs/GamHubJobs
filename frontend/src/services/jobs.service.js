// Jobs: /api/jobs
import { del, enc, get, post, put, query } from './http.js';

export const list = (params) => get(`/jobs${query(params)}`);
export const filters = () => get('/jobs/filters');
export const index = () => get('/jobs/index');
export const bySlug = (slug) => get(`/jobs/${enc(slug)}`);
export const mine = () => get('/jobs/mine');
export const create = (data) => post('/jobs', data);
export const update = (id, data) => put(`/jobs/${id}`, data);
export const cancelChange = (id) => del(`/jobs/${id}/change`);
export const close = (id) => post(`/jobs/${id}/close`);
export const remove = (id) => del(`/jobs/${id}`);
