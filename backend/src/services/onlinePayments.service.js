// Joins our orders with ModemPay's payments. ModemPay's own answer is the only proof of payment:
// the return page and the webhook only tell us to ask.
import { hashToken } from '../lib/crypto.js';
import { conflict } from '../lib/errors.js';
import { audit, notify } from '../lib/helpers.js';
import { createIntent, findIntent } from '../lib/modempay.js';
import { PLANS } from '../lib/plans.js';
import { Payment, User } from '../models/index.js';
import { confirmPayment } from './payments.service.js';

/** The page where the person pays. The same link comes back while it still works, so an order is not paid twice. */
export async function startCheckout(id) {
  const now = new Date();
  // One at a time: two quick clicks must not make two payments.
  const payment = await Payment.findOneAndUpdate({ _id: id, status: 'pending', $or: [{ checkoutLock: null }, { checkoutLock: { $lt: new Date(now - 30_000) } }] },
    { $set: { checkoutLock: now } }, { returnDocument: 'after' }).select('+intents');
  if (!payment) throw conflict('This order is already paid, cancelled, or being opened in another tab.', 'NOT_PAYABLE');
  try {
    const open = payment.intents.find((i) => i.expiresAt > new Date(now.getTime() + 2 * 60_000));
    if (open) {
      const { status } = await findIntent(open.secret);
      if (['requires_payment_method', 'failed'].includes(status)) return open.link;
      if (['successful', 'processing'].includes(status)) throw conflict('ModemPay already has a payment for this order. Reload this page in a minute.', 'ALREADY_PAYING');
    }
    const intent = await createIntent(payment, PLANS[payment.listingType][payment.plan].label);
    await Payment.updateOne({ _id: id }, { $push: { intents: intent }, $set: { onlineAt: now } });
    return intent.link;
  } finally { await Payment.updateOne({ _id: id }, { $unset: { checkoutLock: 1 } }); }
}

/** Money arrived that does not fit an order. A person has to look, so every administrator is told, once. */
export async function flagProblem(id, problem) {
  const payment = await Payment.findOneAndUpdate({ _id: id, problem: { $ne: problem } }, { $set: { problem } }, { returnDocument: 'after' });
  if (!payment) return;
  for (const admin of await User.find({ role: 'admin' }, '_id')) await notify(admin._id, `A payment needs attention: ${problem}`, '/admin?tab=payments');
  await audit(null, 'payment.problem', payment, { problem });
}

/** Asks ModemPay about an order and unlocks the plan if it was paid. Safe to repeat. */
export async function checkOnline(id) {
  const payment = await Payment.findById(id).select('+intents');
  let waiting = false;
  for (const { secret } of payment?.intents ?? []) {
    const found = await findIntent(secret);
    if (found.status === 'processing') waiting = true;
    if (found.status !== 'successful') continue;
    const reference = found.id ? String(found.id) : `intent-${hashToken(secret).slice(0, 24)}`;
    if (found.currency !== payment.currency || Number(found.amount) !== payment.amount) {
      await flagProblem(id, `ModemPay received ${found.amount} ${found.currency}, but the order is ${payment.amount} ${payment.currency}.`);
      continue;
    }
    try { await confirmPayment(id, { reference, provider: 'modempay' }); } catch (err) {
      if (!['ALREADY_PROCESSED', 'LISTING_GONE', 'DUPLICATE_REFERENCE'].includes(err.code)) throw err;
      const now = await Payment.findById(id);
      if (now.status === 'paid' && now.provider === 'modempay' && now.reference === reference) continue; // already counted
      await flagProblem(id, `ModemPay received the money, but the order was ${err.code === 'LISTING_GONE' ? 'for a listing that no longer exists' : now.status === 'paid' ? 'already paid another way' : now.user ? now.status : 'from a deleted account'}. Consider a refund. ModemPay allows it for 48 hours.`);
    }
  }
  return { payment: payment && await Payment.findById(id), waiting };
}
