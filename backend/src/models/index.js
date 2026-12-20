import mongoose from 'mongoose';
import { LISTING_TYPES, PLAN_KEYS } from '../lib/plans.js';

const { Schema, model } = mongoose;
const ref = (name, extra) => ({ type: Schema.Types.ObjectId, ref: name, ...extra });
const str = (extra) => ({ type: String, trim: true, default: '', ...extra });
const opts = { timestamps: true };

/* Validation. The API checks every field first, with tighter limits (lib/validate.js). These are the
   database's own last line: generous, so listings imported from the old website still save. */
const SHORT = 300; const LONG = 20_000; const LINK = 1000;
const short = (extra) => str({ maxlength: SHORT, ...extra });
const long = (extra) => str({ maxlength: LONG, ...extra });
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const emailField = (extra) => str({ maxlength: 254, lowercase: true, validate: { validator: (v) => !v || EMAIL.test(v), message: 'Not an email address' }, ...extra });
const link = () => str({ maxlength: LINK, validate: { validator: (v) => !/^\s*(javascript|data|vbscript):/i.test(v), message: 'Not a web link' } });
const upTo = (n) => ({ validator: (v) => v.length <= n, message: `At most ${n}` });

/* ── People and sessions ── */
const userSchema = new Schema({
  email: { ...emailField({ required: true }), default: undefined, unique: true },
  passwordHash: { type: String, required: true, select: false },
  name: short({ required: true }), phone: str({ maxlength: 30 }),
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
  companyName: short({ required: true }), title: short({ required: true }),
  location: short(), category: short({ index: true }), type: short(), salary: short(), experience: short(),
  description: long(), requirements: long(), perks: long(), logoUrl: link(),
  contactEmail: emailField(), applyInfo: long(), applyUrl: link(),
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
  name: short({ required: true }), description: long(), industry: short(), location: short(), website: link(),
  email: emailField(), phone: str({ maxlength: 30 }), logoUrl: link(), size: short(), founded: short(),
}, opts);
export const Company = model('Company', companySchema);

export const VISIBILITY = ['public', 'employers', 'hidden'];
const talentSchema = new Schema({
  ...listing,
  owner: ref('User', { required: true, unique: true }),
  name: short({ required: true }), title: short({ required: true }), category: short({ index: true }), summary: long(),
  skills: { type: [{ type: String, maxlength: 100 }], validate: upTo(50) }, experience: long(), location: short(), availability: short(), jobType: short(), salary: short(), link: link(),
  contactEmail: emailField(), contactPhone: str({ maxlength: 30 }),
  // The candidate's own choices. "employers": only people who may see contact details. "hidden": nobody.
  visibility: { type: String, enum: VISIBILITY, default: 'public' }, showName: { type: String, enum: ['full', 'short'], default: 'full' },
  consentAt: Date, // when they last agreed to publish it
  workHistory: { type: [{ _id: false, role: short(), company: short(), period: short(), description: long() }], validate: upTo(30) },
  education: { type: [{ _id: false, degree: short(), institution: short(), year: short() }], validate: upTo(30) },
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
  cvId: { type: Schema.Types.ObjectId, required: true }, coverLetter: long(),
  status: { type: String, enum: APPLICATION_STATUSES, default: 'submitted', index: true },
  history: [{ _id: false, status: { type: String, enum: APPLICATION_STATUSES }, at: { type: Date, default: Date.now }, note: str({ maxlength: 2000 }) }],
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
  total: { type: Number, required: true, min: 1 }, used: { type: Number, default: 0, min: 0 },
  expiresAt: { type: Date, default: null },
}, opts);
export const JobCredit = model('JobCredit', jobCreditSchema);

/** Counts for rate limits. Written by lib/rate-limits.js. */
const rateLimitSchema = new Schema({ _id: String, count: Number, resetAt: { type: Date, index: { expireAfterSeconds: 0 } } });
export const RateLimit = model('RateLimit', rateLimitSchema);

/* ── Records ── */
const notificationSchema = new Schema({
  user: ref('User', { required: true, index: true }), message: { type: String, required: true, maxlength: 1000 }, link: str({ maxlength: LINK }), readAt: Date,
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
