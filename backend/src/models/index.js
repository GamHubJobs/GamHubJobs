import mongoose from 'mongoose';
import { LISTING_TYPES, PLAN_KEYS } from '../lib/plans.js';

const { Schema, model } = mongoose;
const ref = (name, extra) => ({ type: Schema.Types.ObjectId, ref: name, ...extra });
const str = (extra) => ({ type: String, trim: true, default: '', ...extra });
const opts = { timestamps: true };

/* ── People and sessions ── */
const userSchema = new Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  name: str({ required: true }), phone: str(),
  role: { type: String, enum: ['candidate', 'employer', 'admin'], required: true, index: true },
  emailVerifiedAt: Date, disabledAt: Date,
  googleId: { type: String, index: { unique: true, sparse: true } }, // set once they used "Continue with Google"
  emailNotices: { type: Boolean, default: true }, // news about jobs and applications. Security emails are always sent
  employerApprovedAt: Date, // set by an administrator; only used if TALENT_CONTACT_POLICY asks for it
  // Administrators only. Encrypted secret, hashed recovery codes, and the last code used.
  twoFactor: { type: new Schema({ secret: String, pending: String, lastStep: Number, enabledAt: Date, recovery: [String] }, { _id: false }), select: false },
}, opts);
export const User = model('User', userSchema);

const sessionSchema = new Schema({
  user: ref('User', { required: true, index: true }),
  tokenHash: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  persistent: Boolean, twoFactorAt: Date,
}, opts);
export const Session = model('Session', sessionSchema);

const emailTokenSchema = new Schema({
  user: ref('User', { required: true, index: true }),
  kind: { type: String, enum: ['verify', 'reset', 'two-factor', 'email'], required: true }, newEmail: String,
  tokenHash: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
}, opts);
export const EmailToken = model('EmailToken', emailTokenSchema);

/* ── Listings ── */
const listing = {
  slug: { type: String, required: true, unique: true },
  owner: ref('User', { default: null, index: true }), // null: added by GamHub Jobs
  plan: { type: String, enum: PLAN_KEYS, default: 'free' },
  status: { type: String, enum: ['pending', 'approved', 'rejected', 'closed'], default: 'pending', index: true },
  reviewNote: str(), approvedAt: Date,
  expiresAt: { type: Date, default: null }, // null: no plan limit
  featured: { type: Boolean, default: false },
  hidden: { type: Boolean, default: false }, // while its owner is suspended
};

const jobSchema = new Schema({
  ...listing,
  company: ref('Company', { default: null, index: true }),
  companyName: str({ required: true }), title: str({ required: true }),
  location: str(), category: str({ index: true }), type: str(), salary: str(), experience: str(),
  description: str(), requirements: str(), perks: str(), logoUrl: str(),
  contactEmail: str(), applyInfo: str(), applyUrl: str(),
  deadline: { type: Date, default: null }, // the job is open until the end of this day
  closedAt: Date, // closed by its owner, or taken down
  credit: ref('JobCredit', { default: null }),
  // New text for a live job, waiting for review. The live text stays until then.
  change: { type: Schema.Types.Mixed, default: null }, changeAt: Date, changeNote: str(),
}, opts);
jobSchema.index({ status: 1, featured: -1, approvedAt: -1 });
export const Job = model('Job', jobSchema);

const companySchema = new Schema({
  ...listing,
  name: str({ required: true }), description: str(), industry: str(), location: str(), website: str(),
  email: str(), phone: str(), logoUrl: str(), size: str(), founded: str(),
}, opts);
export const Company = model('Company', companySchema);

export const VISIBILITY = ['public', 'employers', 'hidden'];
const talentSchema = new Schema({
  ...listing,
  owner: ref('User', { required: true, unique: true }),
  name: str({ required: true }), title: str({ required: true }), category: str({ index: true }), summary: str(),
  skills: [String], experience: str(), location: str(), availability: str(), jobType: str(), salary: str(), link: str(),
  contactEmail: str(), contactPhone: str(),
  // The candidate's own choices. "employers": only people who may see contact details. "hidden": nobody.
  visibility: { type: String, enum: VISIBILITY, default: 'public' }, showName: { type: String, enum: ['full', 'short'], default: 'full' },
  consentAt: Date, // when they last agreed to publish it
  workHistory: [{ _id: false, role: String, company: String, period: String, description: String }],
  education: [{ _id: false, degree: String, institution: String, year: String }],
}, opts);
export const TalentProfile = model('TalentProfile', talentSchema);

/** One row per free listing used. The unique index is what enforces "one free listing". */
const freeUsageSchema = new Schema({
  user: ref('User', { required: true }), listingType: { type: String, enum: LISTING_TYPES, required: true },
}, opts);
freeUsageSchema.index({ user: 1, listingType: 1 }, { unique: true });
export const FreeUsage = model('FreeUsage', freeUsageSchema);

const savedJobSchema = new Schema({ user: ref('User', { required: true }), job: ref('Job', { required: true, index: true }) }, opts);
savedJobSchema.index({ user: 1, job: 1 }, { unique: true });
export const SavedJob = model('SavedJob', savedJobSchema);

/* ── Applications ── */
export const APPLICATION_STATUSES = ['submitted', 'reviewing', 'shortlisted', 'interview', 'offered', 'hired', 'rejected', 'withdrawn'];
const applicationSchema = new Schema({
  job: ref('Job', { required: true, index: true }), candidate: ref('User', { required: true, index: true }),
  jobTitle: String, companyName: String, // kept so a candidate's history survives a removed job
  cvId: { type: Schema.Types.ObjectId, required: true }, coverLetter: str(),
  status: { type: String, enum: APPLICATION_STATUSES, default: 'submitted', index: true },
  history: [{ _id: false, status: String, at: { type: Date, default: Date.now }, note: String }],
}, opts);
applicationSchema.index({ job: 1, candidate: 1 }, { unique: true });
export const Application = model('Application', applicationSchema);

/* ── Private documents: only ever read or changed by their owner ── */
const savedDocumentSchema = new Schema({
  user: ref('User', { required: true }),
  kind: { type: String, enum: ['cv', 'letter', 'career'], required: true },
  key: { type: String, required: true }, // "cv", "career" or "letter:<id>"
  data: { type: Schema.Types.Mixed, required: true }, rev: { type: Number, required: true },
}, { ...opts, minimize: false });
savedDocumentSchema.index({ user: 1, key: 1 }, { unique: true });
export const SavedDocument = model('SavedDocument', savedDocumentSchema);

const practiceSchema = new Schema({
  user: ref('User', { required: true }),
  jobSlug: { type: String, required: true }, jobTitle: String, companyName: String, // kept so practice survives a removed job
  status: { type: String, enum: ['active', 'completed'], default: 'active' }, endedAt: Date,
  data: { type: Schema.Types.Mixed, required: true }, rev: { type: Number, required: true },
}, { ...opts, minimize: false });
practiceSchema.index({ user: 1, jobSlug: 1, createdAt: 1 });
// One practice interview at a time for each job.
practiceSchema.index({ user: 1, jobSlug: 1 }, { unique: true, partialFilterExpression: { status: 'active' }, name: 'one_active' });
export const PracticeSession = model('PracticeSession', practiceSchema);

/* ── Payments ── */
const paymentSchema = new Schema({
  user: ref('User', { default: null, index: true }), // null once the account is deleted
  listingType: { type: String, enum: LISTING_TYPES, required: true },
  plan: { type: String, enum: PLAN_KEYS, required: true },
  listingId: { type: Schema.Types.ObjectId, default: null },
  amount: { type: Number, required: true, min: 1 }, currency: { type: String, required: true },
  status: { type: String, enum: ['pending', 'paid', 'cancelled'], default: 'pending', index: true },
  provider: { type: String, default: 'manual' }, reference: String,
  // Online payments started for this order. The secrets stay on the server.
  intents: { type: [new Schema({ secret: String, link: String, expiresAt: Date }, { _id: false })], select: false, default: [] },
  onlineAt: Date, checkoutLock: Date, problem: str(),
  paidAt: Date, confirmedBy: ref('User'),
}, opts);
// The same provider payment can never be counted twice.
paymentSchema.index({ provider: 1, reference: 1 }, { unique: true, partialFilterExpression: { reference: { $type: 'string' } } });
export const Payment = model('Payment', paymentSchema);

/** Job posts bought in a bundle. */
const jobCreditSchema = new Schema({
  user: ref('User', { required: true, index: true }),
  payment: ref('Payment', { required: true, unique: true }),
  plan: { type: String, enum: PLAN_KEYS, required: true },
  total: { type: Number, required: true }, used: { type: Number, default: 0 },
  expiresAt: { type: Date, default: null },
}, opts);
export const JobCredit = model('JobCredit', jobCreditSchema);

/** Counts for rate limits. Written by lib/rate-limits.js. */
const rateLimitSchema = new Schema({ _id: String, count: Number, resetAt: { type: Date, index: { expireAfterSeconds: 0 } } });
export const RateLimit = model('RateLimit', rateLimitSchema);

/* ── Records ── */
const notificationSchema = new Schema({
  user: ref('User', { required: true, index: true }), message: { type: String, required: true }, link: str(), readAt: Date,
}, opts);
export const Notification = model('Notification', notificationSchema);

const auditSchema = new Schema({
  actor: ref('User', { default: null }), action: { type: String, required: true, index: true },
  targetType: String, targetId: Schema.Types.ObjectId, details: Schema.Types.Mixed,
}, opts);
export const AuditLog = model('AuditLog', auditSchema);

/** A listing someone reported as a scam, wrong, offensive or a duplicate. Administrators decide. */
export const REPORT_REASONS = ['scam', 'wrong', 'offensive', 'duplicate', 'other'];
export const REPORT_TARGETS = ['job', 'company', 'talent'];
const reportSchema = new Schema({
  reporter: ref('User', { default: null, index: true }), // null once the account is deleted
  targetType: { type: String, enum: REPORT_TARGETS, required: true },
  target: { type: Schema.Types.ObjectId, required: true },
  targetName: str({ maxlength: 200 }), // kept so the report still reads well if the listing goes
  reason: { type: String, enum: REPORT_REASONS, required: true },
  details: str({ maxlength: 1000 }),
  status: { type: String, enum: ['open', 'resolved', 'dismissed'], default: 'open', index: true },
  decidedBy: ref('User'), decidedAt: Date, note: str({ maxlength: 1000 }),
}, opts);
// One report per person per listing, so nobody can pile reports on a competitor.
reportSchema.index({ reporter: 1, targetType: 1, target: 1 }, { unique: true, partialFilterExpression: { reporter: { $type: 'objectId' } } });
reportSchema.index({ targetType: 1, target: 1 });
export const Report = model('Report', reportSchema);
