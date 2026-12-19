// Owner policies, set by CV_ACCESS_MONTHS and TALENT_CONTACT_POLICY. Both are off by default.
import { config } from '../config.js';
import { Application, Job, User } from '../models/index.js';
import { addDays } from './plans.js';

/** When a job stopped taking applications, or will: closed by hand, plan ended, or deadline passed. */
export function jobEndsAt(job) {
  const dates = [job.closedAt, job.expiresAt, job.deadline && addDays(job.deadline, 1)].filter(Boolean);
  return dates.length ? new Date(Math.min(...dates)) : null;
}
/** Adds calendar months. 31 August plus 6 months is the last day of February. */
export function addMonths(date, months) {
  const d = new Date(date); const day = d.getUTCDate();
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + months);
  d.setUTCDate(Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
  return d;
}
/** The last moment an employer can open CVs sent to this job, or null for no limit. Worked out on
    every request, so it is exact, needs no nightly job, and never deletes a candidate's file. */
export function cvAccessUntil(job, months = config.cvAccessMonths) {
  const end = months && jobEndsAt(job);
  return end ? addMonths(end, months) : null;
}
export const cvAccessEnded = (job, months) => { const until = cvAccessUntil(job, months); return !!until && until <= new Date(); };
/** What the functions above need to know about a job. */
export const JOB_END_FIELDS = 'closedAt expiresAt deadline';

const counted = { approvedAt: { $ne: null }, status: { $in: ['approved', 'closed'] }, hidden: { $ne: true } };
/** "shown" if this person may see talent contact details, otherwise the reason why not. */
export async function contactAccess(user, policy = config.contactPolicy) {
  if (!user) return 'sign-in';
  if (user.role === 'admin') return 'shown';
  if (user.role !== 'employer') return 'employers-only';
  if (!user.emailVerifiedAt) return 'confirm-email';
  if (policy === 'confirmed-email') return 'shown';
  if (!user.employerApprovedAt) return 'not-approved';
  if (policy === 'approved-job' && !await Job.exists({ owner: user._id, ...counted })) return 'needs-job';
  return 'shown';
}

/** What turning the policies on would do today, so the owner can decide with real numbers. */
export async function policyPreview(months) {
  const ended = (await Job.find({ owner: { $ne: null } }, JOB_END_FIELDS)).filter((j) => cvAccessEnded(j, months)).map((j) => j._id);
  const employers = { role: 'employer', emailVerifiedAt: { $ne: null }, disabledAt: null };
  const withJob = await Job.distinct('owner', counted);
  const [applicationsEnded, total, approved, approvedWithJob] = await Promise.all([
    Application.countDocuments({ job: { $in: ended }, status: { $ne: 'withdrawn' } }), User.countDocuments(employers),
    User.countDocuments({ ...employers, employerApprovedAt: { $ne: null } }),
    User.countDocuments({ ...employers, employerApprovedAt: { $ne: null }, _id: { $in: withJob } })]);
  return { months, applicationsEnded, employers: { total, approved, approvedWithJob } };
}
