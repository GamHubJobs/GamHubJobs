// Talent profiles. lib/policies.js decides who sees contact details.
import { notFound } from '../lib/errors.js';
import { audit, liveFilter, paginate, slugify, view } from '../lib/helpers.js';
import { contactAccess } from '../lib/policies.js';
import { searchPattern } from '../lib/validate.js';
import { Report, TalentProfile } from '../models/index.js';

const visibleTo = (access) => ({ visibility: { $nin: access === 'shown' ? ['hidden'] : ['hidden', 'employers'] } });

export async function list(user, q) {
  const access = await contactAccess(user);
  const filter = { ...liveFilter(), ...visibleTo(access) };
  if (q.q) filter.$and = [{ $or: ['title', 'category', 'skills', 'location'].map((f) => ({ [f]: searchPattern(q.q) })) }];
  const result = await paginate(TalentProfile.find(filter).sort({ featured: -1, approvedAt: -1, _id: 1 }), q);
  return { ...result, items: result.items.map((t) => view.talent(t)) };
}

/** The profile, with contact details only for its owner and for employers the policy allows. Each view of them is logged. */
export async function bySlug(slug, user) {
  const access = await contactAccess(user);
  const profile = await TalentProfile.findOne({ slug, ...liveFilter() });
  const mine = !!user && String(profile?.owner) === String(user._id);
  const wanted = { public: true, employers: access === 'shown', hidden: false }[profile?.visibility ?? 'public'];
  if (!profile || !(mine || wanted)) throw notFound('Profile');
  const contact = mine || access === 'shown';
  if (contact && !mine) await audit(user, 'talent.contact', profile);
  return { profile: view.talent(profile, { contact }), contact: contact ? 'shown' : access };
}

export async function mine(user) {
  const profile = await TalentProfile.findOne({ owner: user._id });
  return profile && view.myTalent(profile);
}
/** Creates or replaces the profile. Every change is reviewed before it is public again. */
export async function save(user, { consent, ...fields }) {
  const data = { ...fields, consentAt: new Date(), name: user.name, status: 'pending', reviewNote: '' };
  const profile = await TalentProfile.findOneAndUpdate({ owner: user._id },
    { $set: data, $setOnInsert: { slug: slugify(data.title) } }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true });
  return view.myTalent(profile);
}
// The candidate's own choices, so they work at once and need no review.
export async function setVisibility(user, choices) {
  const profile = await TalentProfile.findOneAndUpdate({ owner: user._id }, { $set: choices }, { returnDocument: 'after' });
  if (!profile) throw notFound('Profile');
  return view.myTalent(profile);
}
export async function remove(user) {
  const profile = await TalentProfile.findOneAndDelete({ owner: user._id });
  if (profile) await Report.updateMany({ targetType: 'talent', target: profile._id, status: 'open' }, { $set: { status: 'resolved', note: 'The candidate deleted the profile', decidedAt: new Date() } });
}
