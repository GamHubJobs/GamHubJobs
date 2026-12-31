// What the Discover page shows and remembers. Jobs, companies and talent are the site's own lists, already loaded and already
// public; posts and videos come from the database (database/supabase/16_discover.sql) a page at a time.
import { type Job, lists } from './bridge';
import { type Item, type Me, NOBODY } from './discover-rank';
import { feedback } from './parts';

export interface Company { id: string; name: string; industry?: string; location?: string; description?: string; logo?: string; featured?: boolean; plan?: string; openJobs?: number; _db?: { id: string } }
export interface Talent { id: string; name: string; title: string; category: string; location: string; experience: string; skills: string; summary: string; educationHistory: { degree: string }[];
  portfolio: { projects: unknown[]; featured: unknown }; image?: string; video?: Video | null; submitted_at?: string; plan?: string; featured?: boolean; _db: { id: string } }
export interface Video { id: string; url: string; creator: string }
export interface Post { id: string; kind: 'video' | 'talent_video' | 'career' | 'opportunity' | 'announcement' | 'community'; title?: string; body: string; link?: string; category: string; category_label: string;
  tags: string[]; published_at: string; by?: string; level?: string; company?: { ref: string; name: string; logo?: string }; video?: Video;
  /** The live Premium talent profile this video belongs to. */
  talent?: { ref: string; name: string; headline?: string; photo?: string };
  likes: number; comments: number; comments_on: boolean; featured: boolean; sponsor?: string; liked: boolean; saved: boolean; mine: boolean }
export interface Tool { id: string; title: string; text: string; view: string; href: string; button: string }
export interface Card extends Item { job?: Job; firm?: Company; person?: Talent; post?: Post; tool?: Tool; why?: string }
export interface Options { categories: { id: string; label: string }[]; on: boolean; submissions: boolean; rewards: boolean; step: number; credit?: { label: string; days: number }; top?: { name: string; videos: number } }
export type Next = { at: string; id: string } | undefined;

interface Platform { call<T>(fn: string, args?: Record<string, unknown>): Promise<T>; signedIn(): boolean; settings(force?: boolean): Promise<Record<string, boolean>>; loadDirectory(): Promise<unknown>; friendly(e: { message: string; hint?: string }): Error & { code: string } }
declare global {
  const GHJPlatform: Platform;
  const GHJAnalytics: { track(name: string, params?: Record<string, unknown>): void };
  const GHJDashboards: { isSaved(ref: string): boolean; apply(job: Job): void; contactTalent(p: Talent): void };
  const companyListings: Company[];
  const supabaseClient: { functions: { invoke(name: string, o: { body: unknown }): Promise<{ data: { url: string } | null; error: { context?: Response } | null }> } } | null;
  function showAuthModal(then?: () => void): void;
  function toast(message: string, kind?: string, ms?: number): void;
  function tbOpenProfilePage(p: Talent): void;
  interface Window { TB_DB_PROFILES?: Talent[] }
}
export const call = <T,>(fn: string, args?: Record<string, unknown>) => GHJPlatform.call<T>(fn, args);
export const signedIn = () => GHJPlatform.signedIn();
export const track = (name: string, params?: Record<string, unknown>) => GHJAnalytics.track(name, params);
export const say = (m: string, kind = 'gold') => toast(m, kind, 5000);
/** Only errors made for people carry a code; anything else is logged and said in our words. */
export const problem = (e: unknown) => {
  const known = (e as { code?: string } | null)?.code;
  if (!known) console.error('[GHJ]', e);
  say(known ? (e as Error).message : 'Something went wrong. Please try again.', 'error');
};
/** Runs what a button or form does: the button turns, and a second press does nothing until there is an answer. */
export async function working(e: Event | undefined, work: () => Promise<unknown>) {
  const form = e?.currentTarget as HTMLElement | null | undefined;
  const b = (form?.tagName === 'FORM' ? form.querySelector('button:not([type="button"])') : form) as HTMLButtonElement | null | undefined;
  if (b?.disabled) return;
  if (b) { b.disabled = true; feedback().busy(b, true); }
  try { await work(); } catch (x) { problem(x); }
  if (b) { b.disabled = false; feedback().busy(b, false); }
}

/* ── Remembered on this device; for a signed-in person the account has it too ── */
interface Local { interests: Pick<Me, 'categories' | 'fields' | 'jobTypes' | 'location'>; hidden: string[] }
const KEY = 'ghj_discover';
export function local(): Local {
  let l: Partial<Local> = {};
  try { l = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { /* start again */ }
  return { interests: { categories: [], fields: [], jobTypes: [], location: '', ...l.interests }, hidden: l.hidden || [] };
}
export function keep(l: Partial<Local>) { try { localStorage.setItem(KEY, JSON.stringify({ ...local(), ...l })); } catch { /* full or private */ } }

interface Mine { interests: { categories: string[]; fields: string[]; job_types: string[]; location: string | null } | null; follows: string[]; hidden: string[];
  talent: { category: string | null; skills: string[]; location: string | null } | null; applied: string[]; marked: string[]; company: boolean | null }
export async function whoAmI(): Promise<{ me: Me; hidden: Set<string>; company: boolean }> {
  const l = local();
  let refs: string[] = [];
  try { refs = (JSON.parse(localStorage.getItem('folio_saved_jobs') || '[]') as { ref: string }[]).map((s) => s.ref); } catch { /* none */ }
  if (refs.length) await lists().find('jobs', refs.slice(-50)).catch(() => {});
  const saved = [...new Set(JOB_LISTINGS.filter((j) => refs.includes(String(j.id))).map((j) => j.category).filter(Boolean))];
  const me: Me = { ...NOBODY, ...l.interests, saved };
  if (!signedIn()) return { me, hidden: new Set(l.hidden), company: false };
  const m = await call<Mine>('get_my_discover').catch(() => null);   // the page still works without it
  if (!m) return { me, hidden: new Set(l.hidden), company: false };
  const i = m.interests;
  return { hidden: new Set([...l.hidden, ...m.hidden]), company: !!m.company,
    me: { ...me, ...(i ? { categories: i.categories, fields: i.fields, jobTypes: i.job_types } : {}), location: (i ? i.location : l.interests.location) || m.talent?.location || '',
      field: m.talent?.category || '', skills: m.talent?.skills || [], applied: m.applied, marked: m.marked, follows: m.follows } };
}

/* ── The site's own lists as cards ── */
const time = (v?: string) => { const t = Date.parse(v || ''); return Number.isNaN(t) ? undefined : t; };
const ref = (j: Job) => j.companyId || (j as Job & { _db?: { companyId?: string } })._db?.companyId || j.company;
export const jobCards = (): Card[] => ghjOpenJobs().map((job) => ({ key: 'job:' + job.id, type: 'job', job, field: job.category, location: job.location, text: `${job.title} ${job.description}`,
  jobType: job.type, company: ref(job), at: time(job.postedDate), closes: ghjDeadlineInfo(job)?.days, paid: ghjPlanRank(job) > 0 }));
export function companyCards(): Card[] {
  const open = ghjOpenJobs();
  return companyListings.map((firm) => ({ key: 'company:' + firm.id, type: 'company', firm, field: firm.industry, location: firm.location, text: firm.description, company: firm.id,
    verified: !!firm._db, paid: !!firm.plan && firm.plan !== 'free', jobs: Math.max(firm.openJobs || 0, open.filter((j) => j.companyId === firm.id || j.company === firm.name).length) }));
}
/** Real profiles only: the talent board's examples are not people. */
export const talentCards = (): Card[] => (window.TB_DB_PROFILES || []).map((person) => ({ key: 'talent:' + person.id, type: 'talent', person, field: person.category, location: person.location,
  text: `${person.title} ${person.skills}`, at: time(person.submitted_at), paid: person.plan !== 'free', featured: person.featured }));
export const postCard = (post: Post): Card => ({ key: 'post:' + post.id, type: post.video ? 'video' : 'post', post, category: post.category, text: `${post.title || ''} ${post.body} ${post.tags.join(' ')} ${post.talent?.headline || ''}`,
  company: post.company?.ref, at: time(post.published_at), likes: post.likes, featured: post.featured, sponsored: !!post.sponsor });
export const TOOLS: Card[] = ([
  { id: 'cv', title: 'Make your CV', text: 'Answer a few questions and download a clean CV.', view: 'wizard', href: '/cv-builder', button: 'Open the CV builder' },
  { id: 'letter', title: 'Write a cover letter', text: 'Start from your CV and the job you want.', view: 'coverletter', href: '/cover-letter', button: 'Write a letter' },
  { id: 'guide', title: 'Career guide', text: 'Career paths, the skills they need, and a quiz to find what suits you.', view: 'career-guide', href: '/career-guide', button: 'Open the career guide' },
  { id: 'match', title: 'See which jobs fit you', text: 'Enter your skills and compare them with the open jobs.', view: 'smart-search', href: '/smart-ai-search', button: 'Match my skills' },
] as Tool[]).map((tool) => ({ key: 'tool:' + tool.id, type: 'tool', tool }));

export const isHidden = (c: Card, hidden: Set<string>) => hidden.has(c.key) || hidden.has('type:' + (c.type === 'tool' ? '' : c.type)) || (!!c.category && hidden.has('category:' + c.category));
export const loadPosts = (tab: string | null, next: Next, limit = 12) => call<{ items: Post[]; next?: { at: string; id: string }; off?: boolean }>('get_discover_posts',
  { p_tab: tab, p_limit: limit, ...(next ? { p_before: next.at, p_before_id: next.id } : {}) });

/* ── TikTok links. The database checks them again; this only helps while typing. ── */
export function readLink(text: string): Video | 'short' | 'embed' | null {
  const u = text.trim();
  if (/[<>]/.test(u)) return 'embed';
  const m = /^https?:\/\/(?:www\.|m\.)?tiktok\.com\/@([A-Za-z0-9._]{2,30})\/(video|photo)\/([0-9]{15,20})\/?(?:[?#]\S*)?$/i.exec(u);
  if (m) return { id: m[3], creator: m[1].toLowerCase(), url: `https://www.tiktok.com/@${m[1].toLowerCase()}/${m[2].toLowerCase()}/${m[3]}` };
  return /^https?:\/\/(?:(?:vm|vt|m|www)\.)?tiktok\.com\/\S+$/i.test(u) ? 'short' : null;
}
/** The video a person pasted, also from a short link; or an error to show them. */
export async function findVideo(text: string): Promise<Video> {
  let v = readLink(text);
  if (v === 'embed') throw new Error('Paste only the link of the video, not the embed code.');
  if (v === null) throw new Error('This is not a TikTok video link. Only TikTok videos can be shared here.');
  if (v === 'short') v = readLink(await expandLink(text.trim()));
  if (!v || typeof v === 'string') throw new Error('That link does not lead to a TikTok video.');
  return v;
}
/** The full link behind a short one, read by our server from TikTok's redirect. */
export async function expandLink(url: string) {
  if (!supabaseClient) throw new Error('GamHub Jobs could not be reached. Check your connection and try again.');
  const { data, error } = await supabaseClient.functions.invoke('tiktok-link', { body: { url } });
  if (error || !data) {
    let m = '';
    try { const b = await error?.context?.json(); if (b?.code) m = b.error; } catch { /* no answer */ }
    throw new Error(m || 'We could not open that short link. Open the video in your browser and copy the long link from the address bar: it has /video/ and a number in it.');
  }
  return data.url;
}
