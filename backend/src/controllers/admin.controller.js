// /api/admin. The admin role is checked for every address in routes/admin.js.
import { objectId, parse, schemas } from '../lib/validate.js';
import * as admin from '../services/admin.service.js';
import { recruitmentStatistics } from '../services/statistics.service.js';

const id = (req) => parse(objectId, req.params.id);
const list = (req) => parse(schemas.listQuery, req.query);

export const overview = async (req, res) => res.json(await admin.overview());
export const statistics = async (req, res) => res.json(await recruitmentStatistics(parse(schemas.statistics, req.query)));

export const listings = async (req, res) => res.json(await admin.listings(String(req.params.type), list(req)));
export async function review(req, res) {
  const type = String(req.params.type);
  admin.typeOf(type); // an unknown type is "not found", whatever else was sent
  res.json({ item: await admin.review(req.user, type, id(req), parse(schemas.review, req.body)) });
}
export const jobChanges = async (req, res) => res.json(await admin.jobChanges(list(req)));
export const decideJobChange = async (req, res) => res.json({ item: await admin.decideJobChange(req.user, id(req), parse(schemas.review, req.body)) });

export const companyNames = async (req, res) => res.json({ items: await admin.companyNames() });
export const ourJob = async (req, res) => res.json({ job: await admin.ourJob(id(req)) });
export const createOurJob = async (req, res) => res.status(201).json({ job: await admin.createOurJob(req.user, parse(schemas.ourJob, req.body)) });
export async function updateOurJob(req, res) {
  await admin.ourJob(id(req)); // a job that is not ours is "not found" before its text is checked
  res.json({ job: await admin.updateOurJob(req.user, id(req), parse(schemas.ourJob, req.body)) });
}
export const setOurJobOpen = async (req, res) => res.json({ job: await admin.setOurJobOpen(req.user, id(req), parse(schemas.jobOpen, req.body).open) });

export const users = async (req, res) => res.json(await admin.users(list(req)));
export const setEmployerApproval = async (req, res) => res.json({ user: await admin.setEmployerApproval(req.user, id(req), parse(schemas.employerApproval, req.body).approved) });
export const setUserStatus = async (req, res) => res.json({ user: await admin.setUserStatus(req.user, id(req), parse(schemas.setUserStatus, req.body).disabled) });
export const policies = async (req, res) => res.json(await admin.policies());

export const payments = async (req, res) => res.json(await admin.payments(list(req)));
export const confirmPayment = async (req, res) => res.json({ payment: await admin.confirm(req.user, id(req), parse(schemas.confirmPayment, req.body).reference) });
export const paymentSolved = async (req, res) => res.json({ payment: await admin.markSolved(req.user, id(req)) });
export const checkPayment = async (req, res) => res.json(await admin.checkWithModemPay(id(req)));
export const cancelPayment = async (req, res) => res.json({ payment: await admin.cancelPayment(req.user, id(req)) });

export const auditLog = async (req, res) => res.json(await admin.auditLog(list(req)));
