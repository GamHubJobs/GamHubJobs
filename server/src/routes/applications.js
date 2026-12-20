import { Router } from 'express';
import multer from 'multer';
import { config } from '../config.js';
import { badRequest, conflict, forbidden, isDuplicate, notFound } from '../lib/errors.js';
import { checkRoom, cvName, cvScan, cvScans, cvView, deleteCv, findCv, listCvs, openCv, saveCv } from '../lib/files.js';
import { audit, isOpen, notify, view } from '../lib/helpers.js';
import { JOB_END_FIELDS, cvAccessEnded } from '../lib/policies.js';
import { objectId, parse, schemas } from '../lib/validate.js';
import { applicantsLink, firstToday, mailNewApplication, mailStatus } from '../lib/notices.js';
import { requireRole, requireUser, requireVerified } from '../middleware.js';
import { Application, Job } from '../models/index.js';

const candidate = [requireRole('candidate'), requireVerified];
const employer = [requireRole('employer', 'admin'), requireVerified];
const same = (a, b) => String(a) === String(b);

/* ── CV files ── */
export function cvRoutes(limits) {
  const r = Router();
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: config.maxCvBytes, files: 1, fields: 0, parts: 1 } }).single('file');

  r.get('/', requireRole('candidate'), async (req, res) => {
    res.json({ items: (await listCvs(req.user._id)).map(cvView) });
  });
  r.post('/', ...candidate, limits.upload, async (req, res, next) => { await checkRoom(req.user._id); next(); }, upload, async (req, res) => {
    if (!req.file) throw badRequest('Choose a file to upload.');
    res.status(201).json({ cv: cvView(await saveCv(req.user._id, req.file)) });
  });

  /** Readable by its owner, and by an employer it was sent to while that application is active. */
  r.get('/:id', requireUser, async (req, res) => {
    const file = await findCv(parse(objectId, req.params.id));
    let allowed = same(file.metadata.owner, req.user._id);
    const mine = allowed;
    if (!allowed) {
      const jobs = await Application.distinct('job', { cvId: file._id, status: { $ne: 'withdrawn' } });
      // The same CV may have gone to several of this employer's jobs. One that is still within its time is enough.
      allowed = (await Job.find({ _id: { $in: jobs }, owner: req.user._id }, JOB_END_FIELDS)).some((j) => !cvAccessEnded(j));
    }
    if (!allowed) throw notFound('File');
    if (cvScan(file) === 'infected') throw forbidden('Our virus scanner blocked this file.', 'INFECTED_FILE');
    if (!mine) await audit(req.user, 'cv.open', { _id: file._id });
    res.set({
      'Content-Type': file.metadata.type, 'Content-Length': file.length, 'Cache-Control': 'private, no-store',
      'Content-Disposition': `attachment; filename="${cvName(file)}"`,
      'Content-Security-Policy': "default-src 'none'; sandbox",
    });
    openCv(file._id).on('error', () => res.destroy()).pipe(res);
  });
  r.delete('/:id', requireRole('candidate'), async (req, res) => {
    const file = await findCv(parse(objectId, req.params.id));
    if (!same(file.metadata.owner, req.user._id)) throw notFound('File');
    if (await Application.exists({ cvId: file._id, status: { $nin: ['withdrawn', 'rejected', 'hired'] } })) {
      throw conflict('This CV is part of an active application. Withdraw the application first.', 'CV_IN_USE');
    }
    await deleteCv(file._id);
    res.status(204).end();
  });
  return r;
}

/* ── Applications ── */
export function applicationRoutes(limits) {
  const r = Router();

  r.post('/jobs/:id', ...candidate, limits.apply, async (req, res) => {
    const { cvId, coverLetter = '' } = parse(schemas.apply, req.body);
    const job = await Job.findById(parse(objectId, req.params.id));
    if (!job?.approvedAt) throw notFound('Job');
    if (!isOpen(job)) throw conflict('Applications for this job have closed.', 'JOB_CLOSED');
    if (!job.owner) throw conflict('Please apply using the instructions on the job page.', 'APPLY_EXTERNALLY');
    const cv = await findCv(cvId);
    if (!same(cv.metadata.owner, req.user._id)) throw notFound('File');

    const fresh = { cvId: cv._id, coverLetter, status: 'submitted' };
    const entry = { status: 'submitted', at: new Date() };
    // Applying again after withdrawing reopens the same application.
    let application = await Application.findOneAndUpdate({ job: job._id, candidate: req.user._id, status: 'withdrawn' },
      { $set: fresh, $push: { history: entry } }, { returnDocument: 'after' });
    if (!application) {
      try {
        application = await Application.create({ ...fresh, job: job._id, candidate: req.user._id, jobTitle: job.title, companyName: job.companyName, history: [entry] });
      } catch (err) {
        if (isDuplicate(err)) throw conflict('You have already applied for this job.', 'ALREADY_APPLIED');
        throw err;
      }
    }
    const byEmail = await firstToday(job);
    await notify(job.owner, `New application for ${job.title}`, applicantsLink(job));
    if (byEmail) mailNewApplication(job);
    res.status(201).json({ application: view.myApplication(application) });
  });

  r.get('/mine', requireRole('candidate'), async (req, res) => {
    const items = await Application.find({ candidate: req.user._id }).sort({ createdAt: -1 }).populate('job', `slug ${JOB_END_FIELDS}`);
    res.json({ items: items.map(view.myApplication) });
  });
  r.post('/:id/withdraw', requireRole('candidate'), async (req, res) => {
    const a = await Application.findOneAndUpdate(
      { _id: parse(objectId, req.params.id), candidate: req.user._id, status: { $nin: ['withdrawn', 'hired', 'rejected'] } },
      { $set: { status: 'withdrawn' }, $push: { history: { status: 'withdrawn', at: new Date() } } },
      { returnDocument: 'after' }).populate('job', `slug ${JOB_END_FIELDS}`);
    if (!a) throw notFound('Active application');
    res.json({ application: view.myApplication(a) });
  });

  /* Employer side: only for jobs they own. Withdrawn applications disappear. */
  r.get('/received/:jobId', ...employer, async (req, res) => {
    const job = await Job.findOne({ _id: parse(objectId, req.params.jobId), owner: req.user._id });
    if (!job) throw notFound('Job');
    const items = await Application.find({ job: job._id, status: { $ne: 'withdrawn' } }).sort({ createdAt: -1 }).populate('candidate', 'name email phone');
    const scans = await cvScans(items.map((a) => a.cvId));
    res.json({ job: view.myJob(job), items: items.map((a) => view.receivedApplication(a, job, scans.get(String(a.cvId)))) });
  });
  r.post('/:id/status', ...employer, async (req, res) => {
    const { status, note } = parse(schemas.applicationStatus, req.body);
    const found = await Application.findById(parse(objectId, req.params.id)).populate('job', `owner ${JOB_END_FIELDS}`);
    if (!found?.job || !same(found.job.owner, req.user._id)) throw notFound('Application');
    const a = await Application.findOneAndUpdate({ _id: found._id, status: { $ne: 'withdrawn' } },
      { $set: { status }, $push: { history: { status, note, at: new Date() } } },
      { returnDocument: 'after' }).populate('candidate', 'name email phone');
    if (!a) throw conflict('The candidate has withdrawn this application.', 'WITHDRAWN');
    if (found.status !== status) {
      await notify(a.candidate?._id, `Your application for ${a.jobTitle} is now: ${status}`, '/candidate');
      mailStatus(a, status);
    }
    const scans = await cvScans([a.cvId]);
    res.json({ application: view.receivedApplication(a, found.job, scans.get(String(a.cvId))) });
  });
  return r;
}
