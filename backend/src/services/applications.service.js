// CV files and job applications. A CV is read only by its owner and by employers it was sent to.
import { badRequest, conflict, forbidden, isDuplicate, notFound } from '../lib/errors.js';
import { checkRoom, cvName, cvScan, cvScans, cvView, deleteCv, findCv, listCvs, openCv, saveCv } from '../lib/files.js';
import { audit, isOpen, notify, view } from '../lib/helpers.js';
import { applicantsLink, firstToday, mailNewApplication, mailStatus } from '../lib/notices.js';
import { JOB_END_FIELDS, cvAccessEnded } from '../lib/policies.js';
import { Application, Job } from '../models/index.js';

const same = (a, b) => String(a) === String(b);

/* ── CV files ── */
export const myCvs = async (user) => (await listCvs(user._id)).map(cvView);
export const checkCvRoom = (user) => checkRoom(user._id);
export async function addCv(user, file) {
  if (!file) throw badRequest('Choose a file to upload.');
  return cvView(await saveCv(user._id, file));
}

/** The file and how to send it, if this person may read it: its owner, or an employer it was sent to while that application is active. */
export async function openCvFor(user, id) {
  const file = await findCv(id);
  const mine = same(file.metadata.owner, user._id);
  let allowed = mine;
  if (!allowed) {
    const jobs = await Application.distinct('job', { cvId: file._id, status: { $ne: 'withdrawn' } });
    // The same CV may have gone to several of this employer's jobs. One that is still within its time is enough.
    allowed = (await Job.find({ _id: { $in: jobs }, owner: user._id }, JOB_END_FIELDS)).some((j) => !cvAccessEnded(j));
  }
  if (!allowed) throw notFound('File');
  if (cvScan(file) === 'infected') throw forbidden('Our virus scanner blocked this file.', 'INFECTED_FILE');
  if (!mine) await audit(user, 'cv.open', { _id: file._id });
  return {
    headers: {
      'Content-Type': file.metadata.type, 'Content-Length': file.length, 'Cache-Control': 'private, no-store',
      'Content-Disposition': `attachment; filename="${cvName(file)}"`,
      'Content-Security-Policy': "default-src 'none'; sandbox",
    },
    stream: () => openCv(file._id),
  };
}

export async function removeCv(user, id) {
  const file = await findCv(id);
  if (!same(file.metadata.owner, user._id)) throw notFound('File');
  if (await Application.exists({ cvId: file._id, status: { $nin: ['withdrawn', 'rejected', 'hired'] } })) {
    throw conflict('This CV is part of an active application. Withdraw the application first.', 'CV_IN_USE');
  }
  await deleteCv(file._id);
}

/* ── Applications ── */
export async function apply(user, jobId, { cvId, coverLetter = '' }) {
  const job = await Job.findById(jobId);
  if (!job?.approvedAt) throw notFound('Job');
  if (!isOpen(job)) throw conflict('Applications for this job have closed.', 'JOB_CLOSED');
  if (!job.owner) throw conflict('Please apply using the instructions on the job page.', 'APPLY_EXTERNALLY');
  const cv = await findCv(cvId);
  if (!same(cv.metadata.owner, user._id)) throw notFound('File');

  const fresh = { cvId: cv._id, coverLetter, status: 'submitted' };
  const entry = { status: 'submitted', at: new Date() };
  // Applying again after withdrawing reopens the same application.
  let application = await Application.findOneAndUpdate({ job: job._id, candidate: user._id, status: 'withdrawn' },
    { $set: fresh, $push: { history: entry } }, { returnDocument: 'after' });
  if (!application) {
    try {
      application = await Application.create({ ...fresh, job: job._id, candidate: user._id, jobTitle: job.title, companyName: job.companyName, history: [entry] });
    } catch (err) {
      if (isDuplicate(err)) throw conflict('You have already applied for this job.', 'ALREADY_APPLIED');
      throw err;
    }
  }
  const byEmail = await firstToday(job);
  await notify(job.owner, `New application for ${job.title}`, applicantsLink(job));
  if (byEmail) mailNewApplication(job);
  return view.myApplication(application);
}

export async function mine(user) {
  const items = await Application.find({ candidate: user._id }).sort({ createdAt: -1 }).populate('job', `slug ${JOB_END_FIELDS}`);
  return items.map(view.myApplication);
}
export async function withdraw(user, id) {
  const a = await Application.findOneAndUpdate(
    { _id: id, candidate: user._id, status: { $nin: ['withdrawn', 'hired', 'rejected'] } },
    { $set: { status: 'withdrawn' }, $push: { history: { status: 'withdrawn', at: new Date() } } },
    { returnDocument: 'after' }).populate('job', `slug ${JOB_END_FIELDS}`);
  if (!a) throw notFound('Active application');
  return view.myApplication(a);
}

/* Employer side: only for jobs they own. Withdrawn applications disappear. */
export async function received(user, jobId) {
  const job = await Job.findOne({ _id: jobId, owner: user._id });
  if (!job) throw notFound('Job');
  const items = await Application.find({ job: job._id, status: { $ne: 'withdrawn' } }).sort({ createdAt: -1 }).populate('candidate', 'name email phone');
  const scans = await cvScans(items.map((a) => a.cvId));
  return { job: view.myJob(job), items: items.map((a) => view.receivedApplication(a, job, scans.get(String(a.cvId)))) };
}

export async function setStatus(user, id, { status, note }) {
  const found = await Application.findById(id).populate('job', `owner ${JOB_END_FIELDS}`);
  if (!found?.job || !same(found.job.owner, user._id)) throw notFound('Application');
  const a = await Application.findOneAndUpdate({ _id: found._id, status: { $ne: 'withdrawn' } },
    { $set: { status }, $push: { history: { status, note, at: new Date() } } },
    { returnDocument: 'after' }).populate('candidate', 'name email phone');
  if (!a) throw conflict('The candidate has withdrawn this application.', 'WITHDRAWN');
  if (found.status !== status) {
    await notify(a.candidate?._id, `Your application for ${a.jobTitle} is now: ${status}`, '/candidate');
    mailStatus(a, status);
  }
  const scans = await cvScans([a.cvId]);
  return view.receivedApplication(a, found.job, scans.get(String(a.cvId)));
}
