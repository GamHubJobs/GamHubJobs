// Reporting a listing: /api/reports
import { del, get, post, put, query } from './http.js';

export const REASONS = [['scam', 'Looks like a scam or asks for money'], ['wrong', 'Wrong or out-of-date details'], ['offensive', 'Offensive or unfair'], ['duplicate', 'Posted twice'], ['other', 'Something else']];
export const create = (data) => post('/reports', data);
export const mine = (params) => get(`/reports${query(params)}`);
export const update = (id, data) => put(`/reports/${id}`, data);
export const remove = (id) => del(`/reports/${id}`);
