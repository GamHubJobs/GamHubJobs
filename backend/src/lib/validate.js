import { z } from 'zod';
import { badRequest } from './errors.js';
import { LISTING_TYPES, PAID_PLANS, PLAN_KEYS } from './plans.js';
import { REPORT_REASONS, REPORT_TARGETS } from '../models/index.js';

export function parse(schema, data) {
  const result = schema.safeParse(data ?? {});
  if (result.success) return result.data;
  const details = result.error.issues.map((i) => ({ field: i.path.join('.') || i.keys?.join(', ') || '', message: i.message }));
  throw badRequest(details[0]?.field ? `${details[0].field}: ${details[0].message}` : 'Please check the form.', 'INVALID_INPUT', details);
}

const text = (max, min = 0) => z.string().trim().min(min).max(max);
const optional = (max) => text(max).optional();
// Blocks javascript: and data: links that would run when clicked.
const webUrl = z.union([z.literal(''), z.url({ protocol: /^https?$/, hostname: z.regexes.domain }).max(500)]).optional();
export const objectId = z.string().regex(/^[a-f0-9]{24}$/, 'Invalid id');
const email = z.string().trim().toLowerCase().pipe(z.email().max(254));
const password = z.string().min(8, 'Use at least 8 characters').refine((p) => Buffer.byteLength(p.normalize('NFKC')) <= 72, 'Use at most 72 characters');
// Must match a real date: 31 February is refused, not moved into March.
const day = z.iso.date().transform((s) => new Date(`${s}T00:00:00Z`));
const plan = z.enum(PLAN_KEYS);

const jobText = {
  title: text(120, 3), companyId: objectId.optional(), companyName: text(100, 1), location: text(100, 1), category: text(60, 1),
  type: z.enum(['Full-Time', 'Part-Time', 'Contract', 'Freelance', 'Internship', 'Remote']),
  salary: optional(80), experience: optional(120), requirements: optional(3000), perks: optional(1000), applyInfo: optional(1500), applyUrl: webUrl,
};

// strictObject refuses unknown fields, so nobody can send role, status, price or owner.
export const schemas = {
  signUp: z.strictObject({
    email, password, name: text(100, 1),
    phone: z.string().trim().regex(/^\+[1-9]\d{6,14}$/, 'Use the full number, such as +2203123456').optional(),
    role: z.enum(['candidate', 'employer']),
  }),
  signIn: z.strictObject({ email, password: z.string().min(1).max(200), remember: z.boolean().default(true) }),
  code: z.strictObject({ code: z.string().min(6).max(40) }),
  setupCode: z.strictObject({ setupCode: z.string().trim().min(20).max(100) }),
  emailOnly: z.strictObject({ email }),
  token: z.strictObject({ token: z.string().min(20).max(100) }),
  resetPassword: z.strictObject({ token: z.string().min(20).max(100), password }),
  changePassword: z.strictObject({ currentPassword: z.string().min(1).max(200), newPassword: password }),
  updateAccount: z.strictObject({
    emailNotices: z.boolean().optional(),
    name: text(100, 1).optional(),
    phone: z.union([z.literal(''), z.string().trim().regex(/^\+[1-9]\d{6,14}$/)]).optional(),
  }),
  changeEmail: z.strictObject({ email, password: z.string().min(1).max(200) }),
  switchRole: z.strictObject({ role: z.enum(['candidate', 'employer']) }),
  saveJobs: z.strictObject({ slugs: z.array(text(120, 1)).min(1).max(100) }),
  deleteAccount: z.strictObject({ password: z.string().min(1).max(200), confirm: z.literal('DELETE') }),

  job: z.strictObject({
    ...jobText, contactEmail: email, description: text(5000, 100), deadline: day, plan,
  }),
  // Added by GamHub Jobs. People apply to the employer directly, so it must say how.
  ourJob: z.strictObject({
    ...jobText, description: text(5000, 30), deadline: z.union([z.literal('').transform(() => null), day]), featured: z.boolean().default(false), seen: z.iso.datetime().optional(),
  }).refine((v) => v.applyInfo || v.applyUrl, { path: ['applyInfo'], message: 'Say how to apply, or add a link' }),
  jobOpen: z.strictObject({ open: z.boolean() }),
  company: z.strictObject({
    name: text(100, 2), description: text(4000, 50), industry: text(80, 1), location: text(100, 1),
    website: webUrl, email, phone: optional(30), logoUrl: webUrl, size: optional(40),
    founded: z.union([z.literal(''), z.string().regex(/^\d{4}$/)]).optional(),
  }),
  visibility: z.strictObject({ visibility: z.enum(['public', 'employers', 'hidden']), showName: z.enum(['full', 'short']) }),
  employerApproval: z.strictObject({ approved: z.boolean() }),
  talent: z.strictObject({
    consent: z.literal(true, 'Please agree before we publish your profile'),
    title: text(120, 2), category: text(80, 1), summary: text(1000, 80), skills: z.array(text(50, 1)).max(30).default([]),
    experience: optional(50), location: optional(100),
    availability: z.enum(['Immediately', '2 Weeks', '1 Month', 'Open to Offers']).default('Open to Offers'),
    jobType: optional(40), salary: optional(80), link: webUrl,
    contactEmail: email, contactPhone: optional(30),
    workHistory: z.array(z.strictObject({ role: text(120, 1), company: optional(120), period: optional(60), description: optional(1000) })).max(20).default([]),
    education: z.array(z.strictObject({ degree: text(160, 1), institution: optional(160), year: optional(20) })).max(20).default([]),
  }),
  apply: z.strictObject({ cvId: objectId, coverLetter: optional(5000) }),
  applicationStatus: z.strictObject({
    status: z.enum(['reviewing', 'shortlisted', 'interview', 'offered', 'hired', 'rejected']), note: optional(1000),
  }),
  review: z.strictObject({ decision: z.enum(['approve', 'reject']), note: optional(500), seen: z.iso.datetime().optional() })
    .refine((v) => v.decision === 'approve' || v.note, { path: ['note'], message: 'Say why it was rejected' }),
  order: z.strictObject({ listingType: z.enum(LISTING_TYPES), plan: z.enum(PAID_PLANS), listingId: objectId.optional() })
    .refine((v) => v.listingType === 'job' ? !v.listingId : v.listingId, { path: ['listingId'], message: 'Choose the listing to upgrade' }),
  confirmPayment: z.strictObject({ reference: text(100, 3) }),
  setUserStatus: z.strictObject({ disabled: z.boolean() }),
  jobQuery: z.object({
    q: optional(100), category: optional(60), type: optional(40), location: optional(100),
    page: z.coerce.number().int().min(1).max(1000).default(1), limit: z.coerce.number().int().min(1).max(50).default(20),
  }),
  report: z.strictObject({ targetType: z.enum(REPORT_TARGETS), targetId: objectId, reason: z.enum(REPORT_REASONS, 'Choose a reason'), details: optional(1000) }),
  reportChange: z.strictObject({ reason: z.enum(REPORT_REASONS, 'Choose a reason'), details: optional(1000) }),
  reportQuery: z.object({ status: z.enum(['open', 'resolved', 'dismissed']).optional(), page: z.coerce.number().int().min(1).max(1000).default(1), limit: z.coerce.number().int().min(1).max(50).default(20) }),
  // Taking a listing down needs a reason, because its owner is told.
  reportDecision: z.strictObject({ status: z.enum(['resolved', 'dismissed']), note: text(1000, 3), takeDown: z.boolean().default(false) }),
  statistics: z.object({ months: z.coerce.number().pipe(z.union([z.literal(3), z.literal(6), z.literal(12)])).default(6) }),
  listQuery: z.object({
    q: optional(100), status: optional(20),
    page: z.coerce.number().int().min(1).max(1000).default(1), limit: z.coerce.number().int().min(1).max(50).default(20),
  }),
};

/** Escapes user text used in a search pattern. */
export const searchPattern = (s) => new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
