// Emails about applications and reviews. The same news is always in the app too, so a message that
// is skipped or fails loses nothing. They hold no names, letters or notes about an applicant.
import { config } from '../config.js';
import { Notification, User } from '../models/index.js';
import { addDays } from './plans.js';
import { sendMailSafely } from './mail.js';

const FOOTER = `\n\nYou can turn these emails off under Account: ${config.appUrl}/account`;
async function send(user, subject, text) {
  const u = user && await User.findOne({ _id: user, disabledAt: null, emailVerifiedAt: { $ne: null }, emailNotices: { $ne: false } }, 'email');
  // A title is someone else's text: one line only, and never too long for a subject.
  if (u) await sendMailSafely({ to: u.email, subject: subject.replace(/\s+/g, ' ').slice(0, 150), text: text + FOOTER });
}
/** Never makes the request wait or fail. */
const later = (fn) => (...args) => { fn(...args).catch((err) => console.error('[notice] failed:', err.message)); };

/** At most one email a day for each job, however many people apply. Call it before the notification is saved. */
export const firstToday = async (job) => !await Notification.exists({ user: job.owner, link: applicantsLink(job), createdAt: { $gt: addDays(new Date(), -1) } });
export const applicantsLink = (job) => `/employer/jobs/${job._id}`;
export const mailNewApplication = later((job) => send(job.owner, `New application for ${job.title}`,
  `Someone applied for your job "${job.title}".\n\nSee the applicants: ${config.appUrl}${applicantsLink(job)}\n\nWe send at most one of these a day for each job, so there may be more than one.`));

const NEWS = {
  shortlisted: 'You are on the shortlist.', interview: 'The employer wants to interview you. They should contact you with the details.',
  offered: 'The employer has made an offer. They should contact you with the details.', hired: 'The employer has marked you as hired. Congratulations!',
  rejected: 'The employer has chosen not to continue with your application this time.',
};
/** Each step is sent once, so changing it back and forth sends nothing new. */
export const mailStatus = later(async (application, status) => {
  if (!NEWS[status] || application.history.filter((h) => h.status === status).length > 1) return;
  await send(application.candidate?._id, `Your application for ${application.jobTitle}`,
    `${application.jobTitle}, ${application.companyName}\n\n${NEWS[status]}\n\nFollow your application: ${config.appUrl}/candidate\n\nNever pay anyone for a job or an interview.`);
});
export const mailReview = later((owner, name, approved, note) => send(owner, approved ? `${name} is now live` : `${name} needs changes`,
  approved ? `${name} is now live on GamHub Jobs.\n\nSee it here: ${config.appUrl}` : `We could not publish ${name}.\n\nReason: ${note}\n\nYou can change it and send it again: ${config.appUrl}`));
