// /api/documents and /api/practice
import { z } from 'zod';
import { careerProgress, cvDraft, letterDraft, practiceSession } from '../lib/documents.js';
import { objectId, parse } from '../lib/validate.js';
import * as documents from '../services/documents.service.js';

const rev = z.number().int().min(0);
const saved = (data) => z.strictObject({ data, rev });
const slug = z.string().min(1).max(120).regex(/^[\w.-]+$/);
const DRAFTS = { cv: cvDraft, career: careerProgress };
const id = (req) => parse(objectId, req.params.id);

/* ── The CV draft and career plan: one of each per person. `kind` is fixed by the route, never sent by the browser. */
export const getDraft = (kind) => async (req, res) => res.json({ item: await documents.getDraft(req.user, kind) });
export const saveDraft = (kind) => async (req, res) => res.json({ item: await documents.saveDraft(req.user, kind, parse(saved(DRAFTS[kind]), req.body)) });
export const deleteDraft = (kind) => async (req, res) => { await documents.deleteDraft(req.user, kind); res.status(204).end(); };

/* ── Cover letters ── */
export async function letters(req, res) {
  res.json({ items: await documents.letters(req.user) });
}
export async function createLetter(req, res) {
  res.status(201).json({ item: await documents.createLetter(req.user, parse(z.strictObject({ data: letterDraft }), req.body).data) });
}
export async function getLetter(req, res) {
  res.json({ item: await documents.getLetter(req.user, id(req)) });
}
export async function saveLetter(req, res) {
  res.json({ item: await documents.saveLetter(req.user, id(req), parse(saved(letterDraft), req.body)) });
}
export async function deleteLetter(req, res) {
  await documents.deleteLetter(req.user, id(req));
  res.status(204).end();
}

/* ── Interview practice ── */
export async function practiceSummary(req, res) {
  res.json({ items: await documents.practiceSummary(req.user) });
}
export async function practiceForJob(req, res) {
  res.json({ items: await documents.practiceForJob(req.user, parse(slug, req.params.slug)) });
}
export async function startPractice(req, res) {
  const { data } = parse(z.strictObject({ data: practiceSession }), req.body);
  res.status(201).json({ item: await documents.startPractice(req.user, parse(slug, req.params.slug), data) });
}
export async function clearPractice(req, res) {
  await documents.clearPractice(req.user, parse(slug, req.params.slug));
  res.status(204).end();
}
export async function getPractice(req, res) {
  res.json({ item: await documents.getPractice(req.user, id(req)) });
}
export async function savePractice(req, res) {
  res.json({ item: await documents.savePractice(req.user, id(req), parse(saved(practiceSession).extend({ finished: z.boolean().default(false) }), req.body)) });
}
export async function deletePractice(req, res) {
  await documents.deletePractice(req.user, id(req));
  res.status(204).end();
}
