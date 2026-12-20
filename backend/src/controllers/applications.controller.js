// /api/cvs and /api/applications
import multer from 'multer';
import { config } from '../config.js';
import { objectId, parse, schemas } from '../lib/validate.js';
import * as applications from '../services/applications.service.js';

/* ── CV files ── */
export async function listCvs(req, res) {
  res.json({ items: await applications.myCvs(req.user) });
}
/** Checked before the file is read, so a full account does not upload 5 MB for nothing. */
export async function checkRoom(req, res, next) {
  await applications.checkCvRoom(req.user);
  next();
}
export const readFile = multer({ storage: multer.memoryStorage(), limits: { fileSize: config.maxCvBytes, files: 1, fields: 0, parts: 1 } }).single('file');
export async function uploadCv(req, res) {
  res.status(201).json({ cv: await applications.addCv(req.user, req.file) });
}
export async function downloadCv(req, res) {
  const { headers, stream } = await applications.openCvFor(req.user, parse(objectId, req.params.id));
  res.set(headers);
  stream().on('error', () => res.destroy()).pipe(res);
}
export async function removeCv(req, res) {
  await applications.removeCv(req.user, parse(objectId, req.params.id));
  res.status(204).end();
}

/* ── Applications ── */
export async function apply(req, res) {
  res.status(201).json({ application: await applications.apply(req.user, parse(objectId, req.params.id), parse(schemas.apply, req.body)) });
}
export async function mine(req, res) {
  res.json({ items: await applications.mine(req.user) });
}
export async function withdraw(req, res) {
  res.json({ application: await applications.withdraw(req.user, parse(objectId, req.params.id)) });
}
export async function received(req, res) {
  res.json(await applications.received(req.user, parse(objectId, req.params.jobId)));
}
export async function setStatus(req, res) {
  res.json({ application: await applications.setStatus(req.user, parse(objectId, req.params.id), parse(schemas.applicationStatus, req.body)) });
}
