// The order of the Discover page. Plain rules, no outside service: points for what the person chose or did here, and one
// sentence that says why. It never looks at age, gender, religion, nationality or anything guessed about a person.
// Pure functions, tested by tests/db/discover-rank.test.mjs.
export type ItemType = 'job' | 'company' | 'talent' | 'post' | 'video' | 'tool';
export interface Item {
  key: string; type: ItemType; field?: string; location?: string; text?: string; jobType?: string; company?: string; category?: string;
  /** When it was published, in milliseconds. */ at?: number;
  /** Days until a job closes. */ closes?: number;
  verified?: boolean; paid?: boolean; featured?: boolean; sponsored?: boolean; likes?: number; jobs?: number;
}
export interface Me {
  categories: string[]; fields: string[]; jobTypes: string[]; location: string; skills: string[]; field: string;
  applied: string[]; saved: string[]; marked: string[]; follows: string[];
}
export const NOBODY: Me = { categories: [], fields: [], jobTypes: [], location: '', skills: [], field: '', applied: [], saved: [], marked: [], follows: [] };
const DAY = 86400000;

const COMMON = new Set(['and', 'the', 'for', 'with', 'services', 'service', 'management', 'general', 'other', 'gambia']);
const words = (s: string | undefined) => (s || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2 && !COMMON.has(w));
/** Fields are named a little differently for jobs and people ("Finance", "Accounting & Finance"): one shared word is enough. */
export const near = (a: string | undefined, b: string | undefined) => { const y = new Set(words(b)); return words(a).some((w) => y.has(w)); };
const anyNear = (list: string[], v: string | undefined) => list.find((x) => near(x, v));

/** Points and the strongest reason. */
export function score(i: Item, me: Me, now: number): { points: number; why: string } {
  let points = 0, best = 0, why = '';
  const add = (n: number, reason = '') => { points += n; if (reason && n > best) { best = n; why = reason; } };
  const chosen = anyNear(me.fields, i.field);
  if (chosen) add(30, `Because you chose ${chosen}`);
  else if (near(me.field, i.field)) add(24, 'Because it fits your talent profile');
  else if (anyNear(me.applied, i.field)) add(18, 'Because you applied for similar jobs');
  else if (anyNear(me.saved, i.field)) add(14, 'Because you saved similar jobs');
  if (i.company && me.follows.includes(i.company)) add(26, 'Because you follow this company');
  if (i.category && me.categories.includes(i.category)) add(25, 'Because you chose this topic');
  else if (i.category && me.marked.includes(i.category)) add(12, 'Because you liked or saved similar posts');
  if (i.jobType && me.jobTypes.includes(i.jobType)) add(10, `Because you look for ${i.jobType} work`);
  if (me.location && near(me.location, i.location)) add(12, `Near ${me.location}`);
  if (me.skills.length && i.text) {
    const text = new Set(words(i.text)), hits = me.skills.filter((s) => { const w = words(s); return w.length > 0 && w.every((x) => text.has(x)); });
    if (hits.length) add(Math.min(6 * hits.length, 18), `Matches your skills: ${hits.slice(0, 2).join(', ')}`);
  }
  if (i.at) add(Math.max(0, 15 - (now - i.at) / DAY / 2));                 // new things first; after a month it no longer matters
  if (i.closes !== undefined && i.closes >= 0 && i.closes <= 7) add(8, 'Closing soon');
  if (i.verified) add(3);
  if (i.jobs) add(Math.min(i.jobs * 2, 8));
  if (i.likes) add(Math.min(Math.log2(i.likes + 1) * 2, 8));
  if (i.featured) add(6);
  if (i.paid) add(3);                                                       // a paid plan helps a little; it never beats a good match
  return { points, why };
}

export const ranked = <T extends Item>(items: T[], me: Me, now: number): (T & { why: string })[] =>
  items.map((i) => ({ i, s: score(i, me, now) })).sort((a, b) => b.s.points - a.s.points || (b.i.at || 0) - (a.i.at || 0) || a.i.key.localeCompare(b.i.key))
    .map(({ i, s }) => ({ ...i, why: s.why }));

/** Takes the next `count` items, following the pattern of kinds. Nothing in `shown` comes again, the same company does not
    come twice within three, and at most one in eight is sponsored. */
export function weave<T extends Item>(pools: Partial<Record<ItemType, T[]>>, pattern: ItemType[], shown: T[], count: number): T[] {
  const used = new Set(shown.map((x) => x.key)), out: T[] = [];
  let at = shown.length, idle = 0;
  while (out.length < count && idle < pattern.length) {
    const type = pattern[at++ % pattern.length];
    const free = (pools[type] || []).filter((x) => !used.has(x.key));
    const last = [...shown, ...out], near3 = last.slice(-3).map((x) => x.company).filter(Boolean);
    const adOk = !last.slice(-7).some((x) => x.sponsored);
    const pick = free.find((x) => (adOk || !x.sponsored) && !(x.company && near3.includes(x.company))) || free.find((x) => adOk || !x.sponsored);
    if (!pick) { idle++; continue; }
    idle = 0; used.add(pick.key); out.push(pick);
  }
  return out;
}
