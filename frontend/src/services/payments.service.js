// Plans and payments: /api/payments
import { get, post } from './http.js';

export const plans = () => get('/payments/plans');
export const mine = () => get('/payments/mine');
export const order = (data) => post('/payments/orders', data);
export const checkout = (id) => post(`/payments/orders/${id}/checkout`);
export const check = (id) => post(`/payments/orders/${id}/check`);
