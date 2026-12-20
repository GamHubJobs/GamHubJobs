// /api/payments
import { objectId, parse, schemas } from '../lib/validate.js';
import * as payments from '../services/payments.service.js';

export const plans = (req, res) => res.json(payments.plans());
export const mine = async (req, res) => res.json(await payments.mine(req.user));
export const createOrder = async (req, res) => res.status(201).json({ payment: await payments.createOrder(req.user, parse(schemas.order, req.body)) });
export const checkout = async (req, res) => res.json({ link: await payments.checkout(req.user, parse(objectId, req.params.id)) });
export const check = async (req, res) => res.json(await payments.check(req.user, parse(objectId, req.params.id)));

/** ModemPay calls this from its own servers. The body arrives as raw bytes, because the signature covers them exactly. */
export async function webhook(req, res) {
  const { status, code, message } = await payments.handleWebhook(req.body, req.get('x-modem-signature'));
  if (status === 200) return res.sendStatus(200);
  return res.status(status).json({ error: { code, message } });
}
