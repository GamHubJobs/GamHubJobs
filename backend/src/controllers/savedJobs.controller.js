// /api/saved-jobs
import { parse, schemas } from '../lib/validate.js';
import * as savedJobs from '../services/savedJobs.service.js';

export async function list(req, res) {
  res.json({ items: await savedJobs.list(req.user._id) });
}
export async function add(req, res) {
  res.json({ items: await savedJobs.add(req.user._id, parse(schemas.saveJobs, req.body).slugs) });
}
export async function remove(req, res) {
  await savedJobs.remove(req.user._id, String(req.params.slug));
  res.status(204).end();
}
