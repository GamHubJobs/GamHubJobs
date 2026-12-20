// Company pages: /api/companies
import { del, enc, get, post, put, query } from './http.js';

export const list = (params) => get(`/companies${query(params)}`);
export const bySlug = (slug) => get(`/companies/${enc(slug)}`);
export const mine = () => get('/companies/mine');
export const create = (data) => post('/companies', data);
export const update = (id, data) => put(`/companies/${id}`, data);
export const remove = (id) => del(`/companies/${id}`);
