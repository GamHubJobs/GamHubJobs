import { Router } from 'express';
import { conflict, forbidden, isDuplicate, notFound } from '../lib/errors.js';
import { audit, notify, transaction, view } from '../lib/helpers.js';
import { CURRENCY, PLANS, addDays } from '../lib/plans.js';
import { parse, schemas } from '../lib/validate.js';
import { requireRole, requireUser, requireVerified } from '../middleware.js';
import { Company, JobCredit, Payment, TalentProfile } from '../models/index.js';

const LISTING = { company: Company, talent: TalentProfile };

export function paymentRoutes(limits) {
  const r = Router();
  // Online payment stays off until ModemPay's official documentation and test keys are confirmed.
  r.get('/plans', (req, res) => res.json({ currency: CURRENCY, plans: PLANS, onlinePayment: false }));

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
  return r;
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
