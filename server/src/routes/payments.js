import { Router } from 'express';
import { conflict, forbidden, isDuplicate, notFound } from '../lib/errors.js';
import { audit, notify, transaction, view } from '../lib/helpers.js';
import { CURRENCY, PLANS, addDays } from '../lib/plans.js';
import { modemPayOn, signedByModemPay } from '../lib/modempay.js';
import { checkOnline, flagProblem, startCheckout } from '../lib/online-payments.js';
import { objectId, parse, schemas } from '../lib/validate.js';
import { requireRole, requireUser, requireVerified } from '../middleware.js';
import { Company, JobCredit, Payment, TalentProfile } from '../models/index.js';

const LISTING = { company: Company, talent: TalentProfile };

export function paymentRoutes(limits) {
  const r = Router();
  r.get('/plans', (req, res) => res.json({ currency: CURRENCY, plans: PLANS, onlinePayment: modemPayOn() }));

  r.get('/mine', requireUser, async (req, res) => {
    const mine = { user: req.user._id };
    const [payments, credits] = await Promise.all([Payment.find(mine).sort({ createdAt: -1 }), JobCredit.find(mine).sort({ createdAt: -1 })]);
    res.json({
      payments: payments.map(view.payment),
      credits: credits.map((c) => ({ plan: c.plan, total: c.total, left: c.total - c.used, expiresAt: c.expiresAt })),
    });
  });

  /* Creates an order for the team to collect payment on, as the website does today.
     The price always comes from the server's own list. */
  r.post('/orders', requireRole('employer', 'candidate'), requireVerified, limits.order, async (req, res) => {
    const { listingType, plan, listingId } = parse(schemas.order, req.body);
    if ((listingType === 'talent') !== (req.user.role === 'candidate')) throw forbidden('That plan is not for your type of account.');
    if (listingId && !await LISTING[listingType].exists({ _id: listingId, owner: req.user._id })) throw notFound('Listing');
    const order = { user: req.user._id, listingType, plan, listingId: listingId ?? null, status: 'pending' };
    const payment = await Payment.findOneAndUpdate(order, // asking twice returns the same order
      { $setOnInsert: { amount: PLANS[listingType][plan].price, currency: CURRENCY, provider: 'manual' } },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true });
    res.status(201).json({ payment: view.payment(payment) });
  });
  const ownOrder = async (req) => {
    if (!modemPayOn()) throw notFound();
    const order = await Payment.exists({ _id: parse(objectId, req.params.id), user: req.user._id });
    if (!order) throw notFound('Order');
    return order._id;
  };
  r.post('/orders/:id/checkout', requireUser, requireVerified, limits.order, async (req, res) => res.json({ link: await startCheckout(await ownOrder(req)) }));
  r.post('/orders/:id/check', requireUser, limits.form, async (req, res) => {
    const { payment, waiting } = await checkOnline(await ownOrder(req));
    res.json({ payment: view.payment(payment), waiting });
  });
  return r;
}

/** Answers 2xx only when the work is done, so ModemPay tries again after a failure. */
export async function modemPayWebhook(req, res) {
  if (!modemPayOn()) throw notFound();
  if (!Buffer.isBuffer(req.body) || !signedByModemPay(req.body, req.get('x-modem-signature'))) return res.status(400).json({ error: { code: 'BAD_SIGNATURE', message: 'Invalid signature' } });
  let event;
  try { event = JSON.parse(req.body.toString()); } catch { return res.status(400).json({ error: { code: 'BAD_BODY', message: 'Invalid body' } }); }
  const order = objectId.safeParse(event?.payload?.metadata?.order_id).data;
  if (order && await Payment.exists({ _id: order })) {
    if (event.event === 'charge.succeeded') await checkOnline(order);
    if (event.event === 'charge.refunded') await flagProblem(order, 'ModemPay refunded this payment, fully or partly. The plan still runs until you decide otherwise.');
  }
  return res.sendStatus(200); // other payments on the same ModemPay account are not ours to judge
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
