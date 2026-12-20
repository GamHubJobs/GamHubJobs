// Administration: /api/admin. The server checks the role on every call.
import { get, post, put, query } from './http.js';

export const overview = () => get('/admin/report');
export const statistics = (months) => get(`/admin/statistics${query({ months })}`);

export const reports = (params) => get(`/admin/reports${query(params)}`);
export const decideReport = (id, data) => post(`/admin/reports/${id}`, data);

export const listings = (type, params) => get(`/admin/listings/${type}${query(params)}`);
export const review = (type, id, data) => post(`/admin/listings/${type}/${id}/review`, data);
export const jobChanges = (params) => get(`/admin/job-changes${query(params)}`);
export const decideJobChange = (id, data) => post(`/admin/job-changes/${id}`, data);

export const companyNames = () => get('/admin/company-names');
export const ourJob = (id) => get(`/admin/jobs/${id}`);
export const createOurJob = (data) => post('/admin/jobs', data);
export const updateOurJob = (id, data) => put(`/admin/jobs/${id}`, data);
export const reopenOurJob = (id, data) => post(`/admin/jobs/${id}/open`, data);

export const users = (params) => get(`/admin/users${query(params)}`);
export const setEmployerApproval = (id, data) => post(`/admin/users/${id}/employer-approval`, data);
export const setUserStatus = (id, data) => post(`/admin/users/${id}/status`, data);
export const policies = () => get('/admin/policies');

export const payments = (params) => get(`/admin/payments${query(params)}`);
export const confirmPayment = (id, data) => post(`/admin/payments/${id}/confirm`, data);
export const solvedPayment = (id) => post(`/admin/payments/${id}/solved`);
export const checkPayment = (id) => post(`/admin/payments/${id}/check`);
export const cancelPayment = (id) => post(`/admin/payments/${id}/cancel`);

export const audit = (params) => get(`/admin/audit${query(params)}`);
