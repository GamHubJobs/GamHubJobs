// Plans, orders and payments. Prices only ever come from lib/plans.js, never from the browser.
import { conflict, forbidden, isDuplicate, notFound } from '../lib/errors.js';
import { audit, notify, transaction, view } from '../lib/helpers.js';
import { modemPayOn, signedByModemPay } from '../lib/modempay.js';
import { CURRENCY, PLANS, addDays } from '../lib/plans.js';
import { objectId } from '../lib/validate.js';
import { Company, JobCredit, Payment, TalentProfile } from '../models/index.js';
import { checkOnline, flagProblem, startCheckout } from './onlinePayments.service.js';

const LISTING = { company: Company, talent: TalentProfile };

export const plans = () => ({ currency: CURRENCY, plans: PLANS, onlinePayment: modemPayOn() });

export async function mine(user) {
  const own = { user: user._id };
  const [payments, credits] = await Promise.all([Payment.find(own).sort({ createdAt: -1 }), JobCredit.find(own).sort({ createdAt: -1 })]);
  return {
    payments: payments.map(view.payment),
    credits: credits.map((c) => ({ plan: c.plan, total: c.total, left: c.total - c.used, expiresAt: c.expiresAt })),
  };
}

/** An order to pay online, or for the team to collect payment on. Asking twice returns the same order. */
export async function createOrder(user, { listingType, plan, listingId }) {
  if ((listingType === 'talent') !== (user.role === 'candidate')) throw forbidden('That plan is not for your type of account.');
  if (listingId && !await LISTING[listingType].exists({ _id: listingId, owner: user._id })) throw notFound('Listing');
  const order = { user: user._id, listingType, plan, listingId: listingId ?? null, status: 'pending' };
  const payment = await Payment.findOneAndUpdate(order,
    { $setOnInsert: { amount: PLANS[listingType][plan].price, currency: CURRENCY, provider: 'manual' } },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true });
  return view.payment(payment);
}

async function ownOrder(user, id) {
  if (!modemPayOn()) throw notFound();
  const order = await Payment.exists({ _id: id, user: user._id });
  if (!order) throw notFound('Order');
  return order._id;
}
/** The address of ModemPay's page for this order. */
export const checkout = async (user, id) => startCheckout(await ownOrder(user, id));
/** Asks ModemPay whether the order was paid. Coming back to the site proves nothing by itself. */
export async function check(user, id) {
  const { payment, waiting } = await checkOnline(await ownOrder(user, id));
  return { payment: view.payment(payment), waiting };
}

/** A message from ModemPay. Returns the HTTP status to answer with: 2xx only when the work is done, so ModemPay tries again after a failure. */
export async function handleWebhook(raw, signature) {
  if (!modemPayOn()) throw notFound();
  if (!Buffer.isBuffer(raw) || !signedByModemPay(raw, signature)) return { status: 400, code: 'BAD_SIGNATURE', message: 'Invalid signature' };
  let event;
  try { event = JSON.parse(raw.toString()); } catch { return { status: 400, code: 'BAD_BODY', message: 'Invalid body' }; }
  const order = objectId.safeParse(event?.payload?.metadata?.order_id).data;
  if (order && await Payment.exists({ _id: order })) {
    if (event.event === 'charge.succeeded') await checkOnline(order);
    if (event.event === 'charge.refunded') await flagProblem(order, 'ModemPay refunded this payment, fully or partly. The plan still runs until you decide otherwise.');
  }
  return { status: 200 }; // other payments on the same ModemPay account are not ours to judge
}

/** The only place a payment becomes "paid". The status check and everything it unlocks
    happen together, so repeating or racing it can never grant a plan twice. */
export async function confirmPayment(id, { reference, admin, provider = 'manual' }) {
  try {
    return await transaction(async (session) => {
      const payment = await Payment.findOneAndUpdate({ _id: id, status: 'pending', user: { $ne: null } },
        { status: 'paid', paidAt: new Date(), reference, provider, confirmedBy: admin?._id }, { session, returnDocument: 'after' });
      if (!payment) throw conflict('This payment was already processed or no longer exists.', 'ALREADY_PROCESSED');
      const plan = PLANS[payment.listingType][payment.plan];
      const now = new Date();

      const Model = LISTING[payment.listingType];
      if (Model) {
        const listing = await Model.findOne({ _id: payment.listingId, owner: payment.user }).session(session);
        if (!listing) throw conflict('The listing for this payment no longer exists. Cancel the payment instead.', 'LISTING_GONE');
        listing.plan = payment.plan;
        listing.featured = !!plan.featured;
        if (listing.approvedAt) listing.expiresAt = addDays(now, plan.days); // otherwise set on approval
        await listing.save({ session });
      }
      if (plan.jobPosts) {
        await JobCredit.create([{ user: payment.user, payment: payment._id, plan: payment.plan, total: plan.jobPosts,
          expiresAt: payment.listingType === 'company' ? addDays(now, plan.days) : null }], { session });
      }
      await notify(payment.user, `Payment received: ${plan.label}`, '/account', session);
      await audit(admin, 'payment.confirm', payment, { reference, amount: payment.amount }, session);
      return payment;
    });
  } catch (err) {
    if (isDuplicate(err)) throw conflict('That reference was already used for another payment.', 'DUPLICATE_REFERENCE');
    throw err;
  }
}
