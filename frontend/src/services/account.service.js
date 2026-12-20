// The signed-in person's own account: /api/account
import { get, patch, post, query } from './http.js';

export const update = (data) => patch('/account', data);
export const changePassword = (data) => post('/account/password', data);
export const changeEmail = (data) => post('/account/email', data);
export const changeRole = (data) => post('/account/role', data);
export const deleteAccount = (data) => post('/account/delete', data);
export const notifications = (params) => get(`/account/notifications${query(params)}`);
export const markNotificationsRead = () => post('/account/notifications/read');
