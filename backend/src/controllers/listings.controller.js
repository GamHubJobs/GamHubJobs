// /api/jobs, /api/companies and /api/talent
import { objectId, parse, schemas } from '../lib/validate.js';
import * as companies from '../services/companies.service.js';
import * as jobs from '../services/jobs.service.js';
import * as talent from '../services/talent.service.js';

const id = (req) => parse(objectId, req.params.id);

/* ── Jobs ── */
export const jobList = async (req, res) => res.json(await jobs.list(parse(schemas.jobQuery, req.query)));
export const jobFilters = async (req, res) => res.json(await jobs.filters());
export const jobIndex = async (req, res) => res.json({ items: await jobs.shortIndex() });
export const jobBySlug = async (req, res) => res.json(await jobs.bySlug(String(req.params.slug), req.user));
export const myJobs = async (req, res) => res.json({ items: await jobs.mine(req.user) });
export const createJob = async (req, res) => res.status(201).json({ job: await jobs.create(req.user, parse(schemas.job, req.body)) });
export const updateJob = async (req, res) => res.json({ job: await jobs.update(req.user, id(req), parse(schemas.job, req.body)) });
export const cancelJobChange = async (req, res) => res.json({ job: await jobs.cancelChange(req.user, id(req)) });
export const closeJob = async (req, res) => res.json({ job: await jobs.close(req.user, id(req)) });
export async function deleteJob(req, res) {
  await jobs.remove(req.user, id(req));
  res.status(204).end();
}

/* ── Companies ── */
export const companyList = async (req, res) => res.json(await companies.list(parse(schemas.listQuery, req.query)));
export const companyBySlug = async (req, res) => res.json(await companies.bySlug(String(req.params.slug)));
export const myCompanies = async (req, res) => res.json({ items: await companies.mine(req.user) });
export const createCompany = async (req, res) => res.status(201).json({ company: await companies.create(req.user, parse(schemas.company, req.body)) });
export const updateCompany = async (req, res) => res.json({ company: await companies.update(req.user, id(req), parse(schemas.company, req.body)) });
export async function deleteCompany(req, res) {
  await companies.remove(req.user, id(req));
  res.status(204).end();
}

/* ── Talent profiles ── */
export const talentList = async (req, res) => res.json(await talent.list(req.user, parse(schemas.listQuery, req.query)));
export const talentBySlug = async (req, res) => res.json(await talent.bySlug(String(req.params.slug), req.user));
export const myTalent = async (req, res) => res.json({ profile: await talent.mine(req.user) });
export const saveTalent = async (req, res) => res.json({ profile: await talent.save(req.user, parse(schemas.talent, req.body)) });
export const setTalentVisibility = async (req, res) => res.json({ profile: await talent.setVisibility(req.user, parse(schemas.visibility, req.body)) });
export async function deleteTalent(req, res) {
  await talent.remove(req.user);
  res.status(204).end();
}
