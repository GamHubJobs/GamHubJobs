// Reads the request, calls the reports service, and sends the answer. No database work here.
import { objectId, parse, schemas } from '../lib/validate.js';
import * as reports from '../services/reports.service.js';

export async function create(req, res) {
  res.status(201).json({ report: await reports.createReport(req.user, parse(schemas.report, req.body)) });
}
export async function listMine(req, res) {
  res.json(await reports.listMyReports(req.user, parse(schemas.listQuery, req.query)));
}
export async function update(req, res) {
  res.json({ report: await reports.updateMyReport(req.user, parse(objectId, req.params.id), parse(schemas.reportChange, req.body)) });
}
export async function remove(req, res) {
  await reports.deleteMyReport(req.user, parse(objectId, req.params.id));
  res.status(204).end();
}

/* Administrators */
export async function list(req, res) {
  res.json(await reports.listReports(parse(schemas.reportQuery, req.query)));
}
export async function decide(req, res) {
  res.json({ report: await reports.decideReport(req.user, parse(objectId, req.params.id), parse(schemas.reportDecision, req.body)) });
}
