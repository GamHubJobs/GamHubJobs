// CV files (/api/cvs) and job applications (/api/applications)
import { del, get, post, upload } from './http.js';

export const cvs = () => get('/cvs');
export const uploadCv = (file) => upload('/cvs', file);
export const removeCv = (id) => del(`/cvs/${id}`);
/** A CV opens in a new tab, so it is a link, not a call. */
export const cvUrl = (id) => `/api/cvs/${id}`;

export const apply = (jobId, data) => post(`/applications/jobs/${jobId}`, data);
export const mine = () => get('/applications/mine');
export const withdraw = (id) => post(`/applications/${id}/withdraw`);
export const received = (jobId) => get(`/applications/received/${jobId}`);
export const setStatus = (id, data) => post(`/applications/${id}/status`, data);
