// /api/account
import { parse, schemas } from '../lib/validate.js';
import { endSession } from '../middleware.js';
import * as account from '../services/account.service.js';

export async function update(req, res) {
  res.json({ user: await account.updateDetails(req.user, parse(schemas.updateAccount, req.body)) });
}
export async function changePassword(req, res) {
  res.json({ message: await account.changePassword(req.user, req.session, parse(schemas.changePassword, req.body)) });
}
export async function changeEmail(req, res) {
  res.json({ message: await account.requestEmailChange(req.user, parse(schemas.changeEmail, req.body)) });
}
export async function switchRole(req, res) {
  res.json({ user: await account.switchRole(req.user, parse(schemas.switchRole, req.body).role) });
}
export async function remove(req, res) {
  const message = await account.deleteAccount(req.user, parse(schemas.deleteAccount, req.body).password);
  await endSession(req, res);
  res.json({ message });
}
export async function notifications(req, res) {
  res.json(await account.notifications(req.user, parse(schemas.listQuery, req.query)));
}
export async function markRead(req, res) {
  await account.markAllRead(req.user);
  res.status(204).end();
}
