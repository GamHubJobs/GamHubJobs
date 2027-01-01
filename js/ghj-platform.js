/* ============================================================
   GAMHUB JOBS — PLATFORM DATA LAYER  (js/ghj-platform.js)
   The one place the site talks to the database functions added in
   database/supabase/07–10 and the Edge Functions in supabase/functions.
   Every rule (who may do what, prices, credits) is enforced by the
   database: this file only asks, and turns refusals into sentences.

   Existing features keep working without it: if Supabase is
   unreachable, or a switch is off, the WhatsApp workflows still run.
   ============================================================ */
(function () {
  'use strict';

  const BUCKET = 'private-documents';
  const MEDIA = 'public-media';          // logos, company pictures, profile photos (database/supabase/10)
  const MAX_FILE = 5 * 1024 * 1024;
  const MAX_PICTURE = 2 * 1024 * 1024;
  const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  const PICTURES = ['image/png', 'image/jpeg', 'image/webp'];
  const FILE_TYPES = { cv: ['application/pdf', DOCX], other: ['application/pdf', DOCX, 'image/jpeg', 'image/png'] };
  const fileTypes = (kind) => FILE_TYPES[kind] || FILE_TYPES.other;
  const JOB_COLUMNS = 'id,slug,title,company,email,location,type,description,requirements,salary,deadline,experience,industry,' +
    'category,website,apply_url,perks,plan,logo_url,expires_at,submitted_at,application_mode,featured,closed_at,company_id';

  let settingsCache = null;
  let accountCache = null;

  const client = () => (typeof supabaseClient !== 'undefined' && supabaseClient && supabaseClient.rpc) ? supabaseClient : null;
  const signedIn = () => typeof currentUser !== 'undefined' && !!currentUser;

  /** An Error with the database's short code (e.code) and a sentence people can read (e.message). */
  function friendly(error) {
    const code = error && (error.hint || error.code) || 'ERROR';
    let message = (error && error.message) || 'Something went wrong. Please try again.';
    if (/COOLDOWN_ACTIVE/.test(message)) { message = 'You have already used your free job listing. Choose Standard or Premium to post more.'; }
    if (/JWT|not authenticated|AUTH_REQUIRED/i.test(message) && code !== 'ACCOUNT_DISABLED') { message = 'Please sign in first.'; }
    const offline = /Failed to fetch|NetworkError|network/i.test(message);
    if (offline) { message = 'GamHub Jobs could not be reached. Check your connection and try again.'; }
    const e = new Error(message);
    e.code = /COOLDOWN_ACTIVE/.test((error && error.message) || '') ? 'FREE_LIMIT' : offline ? 'NETWORK' : code;
    return e;
  }
  const READS = /^(get_|list_|browse_|count_|admin_list|admin_overview|admin_research|admin_contributors?$|admin_discover_(list|insights|setup|waiting)|document_path)/;
  /** An error that came back from the database. Its own refusals carry a short code in "hint" and are sentences written for
      people; everything else (server faults, half answers, technical texts) is said in our words and only logged as a code. */
  function dbError(error, fn) {
    const e = error || {}, raw = String(e.message || '');
    const as = (code, message) => friendly({ hint: code, message });
    if (/COOLDOWN_ACTIVE/.test(raw) || (e.code === 'P0001' && /^[A-Z][A-Z0-9_]+$/.test(e.hint || ''))) return friendly(e);
    if (/no answer in time|AbortError|TimeoutError/.test(raw) || e.code === '57014') {
      return as('TIMEOUT', !fn || READS.test(fn) ? 'This is taking too long. Check your connection and try again.'
        : 'No answer came back in time, so we cannot tell whether this was saved. Check your dashboard before you send it again.');
    }
    if (/Failed to fetch|NetworkError|network|Load failed/i.test(raw)) return friendly({ message: 'Failed to fetch' });
    if (/^PGRST30/.test(e.code || '') || /JWT/.test(raw)) return as('AUTH_REQUIRED', signedIn() ? 'Your sign-in has ended. Please sign in again.' : 'Please sign in first.');
    if (e.code === '42501') return signedIn() ? as('NO_ACCESS', 'Your account does not have access to this.') : as('AUTH_REQUIRED', 'Please sign in first.');
    console.warn('[GHJ]', fn || 'request', e.code || 'SERVER');
    if (/^2[23]/.test(e.code || '')) return as(e.code, 'Some of these details were not accepted. Check what you typed and try again.');
    return as(e.code || 'SERVER', 'Something went wrong on our side. Please try again in a moment.');
  }

  async function call(fn, args) {
    const db = client();
    if (!db) throw friendly({ message: 'Failed to fetch' });
    const { data, error } = await db.rpc(fn, args || {});
    if (error) { const e = dbError(error, fn); GHJAnalytics.failed(fn, e.code); throw e; }
    GHJAnalytics.done(fn, args, data);
    return data;
  }

  /** Switches set by an administrator. Readable without signing in. Defaults keep today's behaviour. */
  async function settings(force) {
    if (settingsCache && !force) return settingsCache;
    const defaults = { platform_submissions: true, whatsapp_submissions: true, platform_applications: true,
      online_payments: false, manual_payments: true, admin_mfa_required: false, email_notices: true,
      discover: true, discover_submissions: true, discover_comments: false, contributor_rewards: true };
    const db = client();
    const unsure = Object.assign({ unsure: true }, defaults);   // not known: pages where it matters say so
    if (!db) return unsure;
    try {
      const { data, error } = await db.from('app_settings').select('key,value');
      if (error || !Array.isArray(data)) return unsure;
      settingsCache = Object.assign({}, defaults);
      data.forEach((r) => { settingsCache[r.key] = r.value === true; });
      return settingsCache;
    } catch (err) { return unsure; }
  }

  async function account(force) {
    if (!signedIn()) { accountCache = null; return null; }
    if (accountCache && !force) return accountCache;
    accountCache = await call('get_my_account');
    return accountCache;
  }

  /* ── Mapping the existing forms' payloads to the database's fields ── */
  function perksText(perks) {
    try { const list = JSON.parse(perks || '[]'); return Array.isArray(list) ? list.join(', ') : String(perks || ''); }
    catch (err) { return String(perks || ''); }
  }
  function isoDeadline(value) {
    if (!value) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    const d = new Date(value);
    return isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
  }
  function jobFromForm(p) {
    return { title: p.title, company: p.company, email: p.email, location: p.location, deadline: isoDeadline(p.deadline),
      description: p.description, requirements: p.requirements, type: p.type, salary: p.salary, experience: p.experience,
      industry: p.industry, category: p.category || p.industry, website: p.website || null, apply_url: p.apply_url || null, perks: perksText(p.perks),
      plan: p.plan || 'free', application_mode: 'both' };
  }
  function companyFromForm(p, media) {
    const extra = [p.founded ? 'Founded: ' + p.founded : '', p.social ? 'Social: ' + p.social : ''].filter(Boolean).join('\n');
    const out = { name: p.name, industry: p.industry, location: p.location, email: p.email, website: p.website || null,
      size: p.size, description: [p.description, extra].filter(Boolean).join('\n\n'), plan: p.plan || 'free' };
    if (media) { out.logo_url = media.logo_url || null; out.gallery = media.gallery || []; }
    return out;
  }
  /** media.photo_url is sent only when a new photo was uploaded, so the present one is kept otherwise. */
  function talentFromForm(p, media) {
    const years = /^less/i.test(p.experience || '') ? 0 : parseInt(String(p.experience || '').replace(/[^0-9].*$/, ''), 10);
    const photo = media && media.photo_url ? { photo_url: media.photo_url } : {};
    return { ...photo, plan: p.plan || 'free', full_name: p.name, headline: p.title, category: p.category, location: p.location, bio: p.summary,
      experience_years: isNaN(years) ? null : Math.min(years, 60), email: p.email, phone: p.phone,
      skills: String(p.skills || '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 40),
      details: { availability: p.availability, job_type: p.job_type, salary: p.salary, link: p.link, cv_link: p.cv_link,
        education: p.educationHistory || [], work: p.workHistory || [], portfolio: p.portfolio || {} } };
  }

  /** A database job, in the shape the existing job board renders. */
  function jobForBoard(j) {
    const date = j.deadline ? new Date(j.deadline + 'T00:00:00Z') : null;
    return {
      id: j.slug, title: j.title, companyId: null, company: j.company, location: j.location || '', category: j.category || j.industry || '',
      industry: j.industry || '', type: String(j.type || 'Full-Time').replace(/^(Full|Part) Time$/i, '$1-Time'), salary: j.salary || '', experience: j.experience || '', plan: j.plan,
      deadline: date ? date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '',
      logo: j.logo_url || '', website: webOnly(j.website), email: j.email || '', applyLink: /^mailto:[^\s]+$/i.test(j.apply_url || '') ? j.apply_url : webOnly(j.apply_url),
      applyInfo: j.apply_url ? 'Apply using the link below.' : (j.email ? 'Apply on GamHub Jobs, or email ' + j.email + '.' : ''),
      description: j.description || '', requirements: j.requirements || '', perks: j.perks || '',
      postedDate: (j.submitted_at || '').slice(0, 10), featured: !!j.featured,
      // Closed by the employer or past its listing period: off the list, but its page stays and says Closed.
      expired: !!j.closed_at || (!!j.expires_at && new Date(j.expires_at) <= new Date()),
      _db: { id: j.id, mode: j.application_mode, closed: !!j.closed_at, expiresAt: j.expires_at, companyId: j.company_id },
    };
  }

  /* ── Approved companies and talent profiles, in the shapes the existing pages draw ── */
  const COMPANY_COLUMNS = 'id,slug,plan,name,industry,location,website,email,phone,size,description,logo_url,gallery,featured,approved_at,expires_at';
  const TALENT_COLUMNS = 'id,slug,plan,full_name,headline,category,location,experience_years,skills,bio,details,featured,photo_url,approved_at,expires_at';
  const webOnly = (u) => (/^https?:\/\//i.test(String(u || '').trim()) ? String(u).trim() : '');
  const picOnly = (u) => (typeof u === 'string' && u.startsWith(projectUrl() + '/storage/v1/object/public/' + MEDIA + '/') ? u : '');
  const text = (v, max) => (typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, max || 300) : '');
  const rows = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object' && !Array.isArray(x)).slice(0, 30) : []);
  const texts = (v) => (Array.isArray(v) ? v.map((x) => text(x)).filter(Boolean).slice(0, 30) : []);

  function companyForBoard(c) {
    return { id: c.slug, name: c.name, industry: c.industry || '', location: c.location || '', website: webOnly(c.website), email: c.email || '',
      phone: c.phone || '', size: c.size || '', description: c.description || '', logo: picOnly(c.logo_url),
      gallery: (c.gallery || []).map(picOnly).filter(Boolean), featured: !!c.featured, plan: c.plan, _db: { id: c.id } };
  }
  /** "details" was typed by the person: only known fields, as plain text, web links and nothing else get through. */
  const videoOnly = (v) => (v && /^[0-9]{15,20}$/.test(v.id) && /^https:\/\/www\.tiktok\.com\/@[a-z0-9._]+\/(video|photo)\/[0-9]+$/.test(v.url) ? { id: v.id, url: v.url, creator: text(v.creator) } : null);
  function talentForBoard(t) {
    const d = t.details && typeof t.details === 'object' ? t.details : {};
    const project = (p, i) => ({ id: 'project-' + i, title: text(p.title), category: text(p.category), role: text(p.role), description: text(p.description, 3000),
      technologies: texts(p.technologies), liveUrl: webOnly(p.liveUrl), githubUrl: webOnly(p.githubUrl), caseStudyUrl: webOnly(p.caseStudyUrl) });
    const pf = d.portfolio && typeof d.portfolio === 'object' ? d.portfolio : {};
    const y = t.experience_years;
    return { id: t.slug, name: t.full_name, title: t.headline || '', category: t.category || '', location: t.location || '',
      experience: y == null ? '' : y === 0 ? 'Less than 1 year' : y + (y === 1 ? ' year' : '+ years'), skills: (t.skills || []).join(', '), summary: t.bio || '',
      availability: text(d.availability), job_type: text(d.job_type), salary: text(d.salary), link: webOnly(d.link), cv_link: webOnly(d.cv_link),
      workHistory: rows(d.work).map((w) => ({ role: text(w.role), company: text(w.company), period: text(w.period), description: text(w.description, 3000), achievements: texts(w.achievements) })),
      educationHistory: rows(d.education).map((e) => ({ degree: text(e.degree), institution: text(e.institution), year: text(e.year), type: text(e.type) })),
      portfolio: { featured: rows([pf.featured]).map(project)[0] || null, projects: rows(pf.projects).map((p, i) => project(p, i + 1)) },
      image: picOnly(t.photo_url), video: videoOnly(t.video), featured: !!t.featured, plan: t.plan, submitted_at: t.approved_at, approved: true, _db: { id: t.id } };
  }

  /* ── The public lists, a page at a time (database/supabase/17_paged_lists.sql) ──
     Everything that has arrived is kept in the lists the pages already use (JOB_LISTINGS, companyListings, TB_DB_PROFILES).
     When a whole list fits in the first page, the browser searches it itself and asks nothing more. */
  const PAGE = 24;
  const companyRow = (c) => Object.assign(companyForBoard(c), typeof c.jobs === 'number' ? { openJobs: c.jobs } : {});
  const LISTS = {
    jobs: { fn: 'browse_jobs', map: jobForBoard, pool: () => (typeof JOB_LISTINGS !== 'undefined' ? JOB_LISTINGS : []), table: 'jobs', columns: JOB_COLUMNS },
    companies: { fn: 'browse_companies', map: companyRow, pool: () => (typeof companyListings !== 'undefined' ? companyListings : []), table: 'companies', columns: COMPANY_COLUMNS },
    talent: { fn: 'browse_talent', map: talentForBoard, pool: () => (window.TB_DB_PROFILES = window.TB_DB_PROFILES || []), table: 'talent_profiles', columns: TALENT_COLUMNS },
  };
  /** Keeps what arrived, once each, and returns the kept entries in the order they came. */
  function keep(kind, rows) {
    const pool = LISTS[kind].pool(), known = new Map(pool.map((x) => [String(x.id), x]));
    return rows.map((r) => {
      const have = known.get(String(r.slug));
      if (have) return have;
      const item = LISTS[kind].map(r);
      pool.push(item); known.set(String(item.id), item);
      return item;
    });
  }
  async function ask(kind, p) {
    const db = client(), list = LISTS[kind];
    if (!db) throw friendly({ message: 'Failed to fetch' });
    const { data, error } = await db.rpc(list.fn, { p });
    // The website can be newer than the database for a short while: then the list is read the way it was before.
    if (error && error.code === 'PGRST202') return { rows: await readWhole(kind), whole: true };
    if (error || !data || !Array.isArray(data.rows)) throw dbError(error, list.fn);
    return data;
  }
  async function readWhole(kind) {
    const list = LISTS[kind], from = client().from(list.table).select(list.columns);
    const { data, error } = await (kind === 'jobs'
      ? from.eq('approved', true).eq('rejected', false).not('slug', 'is', null).order('submitted_at', { ascending: false }).limit(500)
      : from.eq('status', 'approved').order('approved_at', { ascending: false }).limit(500));
    if (error || !Array.isArray(data)) throw dbError(error);
    return kind === 'jobs' ? data : data.filter((r) => !r.expires_at || new Date(r.expires_at) > new Date());
  }
  /** The first page of a list, once. Resolves to how many entries were added; never fails (a later call tries again). */
  function load(kind) {
    const list = LISTS[kind];
    list.first = list.first || (async () => {
      try {
        const before = list.pool().length, r = await ask(kind, { limit: PAGE, facets: kind === 'jobs' });
        const items = keep(kind, r.rows);
        Object.assign(list, { whole: !!r.whole || items.length >= r.total, answer: Object.assign({}, r, { items }), failed: false });
        return list.pool().length - before;
      } catch (err) { list.first = null; list.failed = true; return 0; }
    })();
    return list.first;
  }
  /** Entries by their address, for one that is not on this device yet. */
  async function find(kind, ids) {
    const list = LISTS[kind], missing = ids.map(String).filter((id) => /^[A-Za-z0-9_-]{1,120}$/.test(id) && !list.pool().some((x) => String(x.id) === id));
    if (missing.length && !list.whole) {
      for (let i = 0; i < missing.length; i += 50) {
        const r = await ask(kind, { slugs: missing.slice(i, i + 50) });
        keep(kind, r.rows);
        if (r.whole) { list.whole = true; break; }
      }
    }
    return ids.map((id) => list.pool().find((x) => String(x.id) === String(id))).filter(Boolean);
  }
  /** Adds jobs that fit a question (see browse_jobs) to the ones on this device. Nothing to do when all are here. */
  async function fetchJobs(p, limit) {
    await load('jobs');
    if (LISTS.jobs.whole) return [];
    const r = await ask('jobs', Object.assign({ limit: Math.min(limit || PAGE, 50) }, p));
    return keep('jobs', r.rows);
  }
  /** A company's open jobs: all of them, for its own page. */
  async function companyJobs(company) {
    if (!company._db) return;
    await load('jobs');
    for (let offset = 0; !LISTS.jobs.whole && offset < 500; offset += 50) {
      const r = await ask('jobs', { company: company._db.id, sort: 'latest', limit: 50, offset });
      keep('jobs', r.rows);
      if (offset + r.rows.length >= r.total || !r.rows.length) return;
    }
  }
  /** The next newest entries, for pages that show a bit of everything (Discover). False when there are no more. */
  async function extend(kind) {
    const list = LISTS[kind];
    await load(kind);
    if (list.whole || list.end) return false;
    if (list.failed) throw friendly({ message: 'Failed to fetch' });
    const r = await ask(kind, { sort: 'latest', limit: PAGE, offset: list.at || 0 });
    keep(kind, r.rows);
    list.at = (list.at || 0) + r.rows.length;
    if (!r.rows.length || list.at >= r.total) list.end = true;
    return true;
  }
  /** Two ordered lists as one, without changing the order inside either. before(a, b): the site's own entry a comes first. */
  function merge(own, rows, before) {
    const out = [], a = own.slice(), b = rows.slice();
    while (a.length && b.length) out.push(before(a[0], b[0]) ? a.shift() : b.shift());
    return out.concat(a, b);
  }
  /** One search, shown a page at a time. o: ask (the question for the database), local() (this device's matches, in order),
      own() (matches among the entries that are not in the database, in order), before(a, b), size, wait (ms, while typing).
      changed(b) is called whenever there is something new to draw: b.items, b.total, b.of, b.facets, b.more, b.busy, b.failed. */
  function browse(kind, o, changed) {
    const list = LISTS[kind], size = o.size || PAGE, question = JSON.stringify(o.ask);
    let want = size, at = 0, total = 0, facets = null, answered = false, live = true, rows = [];
    const b = { items: [], total: 0, of: 0, facets: null, more: false, busy: false, failed: false, searching: true };
    const ended = () => at >= total;
    const all = () => (list.whole || !answered ? o.local() : merge(o.own(), rows, o.before));
    /** Entries that are certainly in their final place: nothing still to come belongs before them. */
    const ready = (l) => (list.whole || !answered || ended() ? l.length : l.lastIndexOf(rows[rows.length - 1]) + 1);
    function show() {
      if (!live) return;
      const l = all(), server = answered && !list.whole;
      b.items = l.slice(0, Math.min(want, ready(l)));
      b.total = server ? l.length - rows.length + Math.max(total, rows.length) : l.length;
      const open = kind === 'jobs' ? ghjOpenJobs() : list.pool();   // closed jobs are not in the list, so not in its number
      b.of = open.filter((x) => !x._db).length + (list.whole || !list.answer ? open.filter((x) => x._db).length : list.answer.total);
      b.facets = server ? facets : null;
      b.searching = b.busy && !list.whole && !answered;
      b.more = b.total > b.items.length;
      changed(b);
    }
    async function page() {
      const first = at === 0 && question === '{}' && list.answer;   // the first page is already here
      const r = first || await ask(kind, Object.assign({}, o.ask, { limit: PAGE, offset: at, facets: kind === 'jobs' && at === 0 }));
      if (!live) return;
      const items = r.items || keep(kind, r.rows);
      if (r.whole) { list.whole = true; return; }
      items.forEach((x) => { if (!rows.includes(x)) rows.push(x); });
      at += items.length; total = items.length ? r.total : at; answered = true;
      if (r.facets) facets = r.facets;
    }
    async function fill() {
      if (b.busy) { show(); return; }
      b.busy = true; b.failed = false; show();
      try {
        await load(kind);
        if (list.failed) throw friendly({ message: 'Failed to fetch' });
        if (live && !list.whole && !answered && o.wait) await new Promise((r) => setTimeout(r, o.wait));
        while (live && !list.whole && (!answered || (!ended() && ready(all()) < want))) await page();
      } catch (err) { b.failed = true; }
      b.busy = false; show();
    }
    b.next = () => { want += size; fill(); };
    b.retry = fill;
    b.redraw = show;
    b.stop = () => { live = false; };
    fill();
    return b;
  }
  /** The line under a list: "Show more", or what went wrong. */
  function moreButton(host, b, noun) {
    if (!host) return;
    host.textContent = '';
    // Nothing on the page yet and the answer is still coming: the shape of the cards instead of an empty space.
    if (b.searching && !b.items.length) { host.innerHTML = GHJFeedback.skeleton.cards(noun === 'profiles' ? 'talent' : 'company', 6); return; }
    if (b.failed && !b.items.length) {
      host.appendChild(GHJFeedback.problem({ error: friendly({ message: 'Failed to fetch' }), title: 'The ' + noun + ' could not be loaded', retry: b.retry }));
      return;
    }
    const add = (label, press) => { const e = document.createElement('button'); e.type = 'button'; e.className = 'btn btn-ghost btn-full'; e.textContent = label; e.disabled = b.busy; e.onclick = press; host.appendChild(e); };
    if (b.failed) {
      const p = document.createElement('p'); p.setAttribute('role', 'alert'); p.textContent = 'Some ' + noun + ' could not be loaded. Check your connection.'; host.appendChild(p);
      add('Try again', b.retry);
    }
    if (b.more && b.items.length) add(b.busy ? 'Loading…' : 'Show more ' + noun, b.next);
  }
  const loadDatabaseJobs = () => load('jobs');
  const loadDirectory = () => Promise.all([load('companies'), load('talent')]).then(([a, b]) => a + b > 0);
  /** Numbers for the whole list of open jobs: from this device when all are here, otherwise from the database's first answer. */
  const jobNumbers = () => (LISTS.jobs.whole || !LISTS.jobs.answer ? null : { total: LISTS.jobs.answer.total, facets: LISTS.jobs.answer.facets });
  const isWhole = (kind) => !!LISTS[kind].whole;
  /** 'busy' until the first page of a list is here, then 'here'; 'failed' when it could not be loaded. */
  const listState = (kind) => (LISTS[kind].answer || LISTS[kind].whole ? 'here' : LISTS[kind].failed ? 'failed' : 'busy');

  /* ── Files ── */
  /** The file's real type, read from its first bytes (the name and the browser's guess can be wrong). */
  async function sniff(file) {
    const h = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    const at = (i, ...b) => b.every((x, k) => h[i + k] === x);
    if (at(0, 0x25, 0x50, 0x44, 0x46)) return 'application/pdf';
    if (at(0, 0x50, 0x4b) && /\.docx$/i.test(file.name)) return DOCX;
    if (at(0, 0x89, 0x50, 0x4e, 0x47)) return 'image/png';
    if (at(0, 0xff, 0xd8, 0xff)) return 'image/jpeg';
    if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return 'image/webp';
    return null;
  }
  const safeName = (file, fallback) => (file.name.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[-.]+/, '').slice(-80) || fallback);
  const projectUrl = () => String((typeof SB_URL !== 'undefined' && SB_URL) || (client() && client().supabaseUrl) || '').replace(/\/+$/, '');
  const projectKey = () => (typeof SB_KEY !== 'undefined' && SB_KEY) || (client() && client().supabaseKey) || '';
  function uploadProblem(status, body) {
    const code = String((body && (body.statusCode || body.error)) || status);
    if (code === '413' || /too large|maximum allowed size/i.test((body && body.message) || '')) return 'The file is too large.';
    if (code === '415' || /mime type/i.test((body && body.message) || '')) return 'This type of file is not accepted.';
    if (status === 401 || status === 403 || code === '403') return 'The upload was refused. If you added many files in the last hour, wait an hour or delete an old file. Otherwise, sign in again.';
    return 'The upload did not finish. Please try again.';
  }
  /** Sends a file to storage the way supabase-js does (one POST), but reports progress (0 to 1) as it goes. */
  async function putObject(bucket, path, file, mime, onProgress) {
    const { data } = await client().auth.getSession();
    const token = data && data.session && data.session.access_token;
    if (!token) throw friendly({ message: 'AUTH_REQUIRED' });
    const url = projectUrl() + '/storage/v1/object/' + bucket + '/' + path.split('/').map(encodeURIComponent).join('/');
    await new Promise((resolve, reject) => {
      const x = new XMLHttpRequest();
      x.open('POST', url);
      x.setRequestHeader('Authorization', 'Bearer ' + token);
      x.setRequestHeader('apikey', projectKey());
      x.setRequestHeader('x-upsert', 'false');
      x.setRequestHeader('cache-control', 'max-age=3600');
      x.setRequestHeader('Content-Type', mime);
      if (onProgress) x.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
      x.onload = () => {
        if (x.status >= 200 && x.status < 300) { if (onProgress) onProgress(1); resolve(); return; }
        let body = null; try { body = JSON.parse(x.responseText); } catch (e) { /* not JSON */ }
        reject(friendly({ hint: 'UPLOAD_FAILED', message: uploadProblem(x.status, body) }));
      };
      x.onerror = () => reject(friendly({ message: 'Failed to fetch' }));
      // A large file may take long on a slow connection, so the limit counts only the time in which nothing moves.
      let still = 0;
      const moved = () => { clearTimeout(still); still = setTimeout(() => { x.abort(); reject(friendly({ hint: 'TIMEOUT', message: 'The upload stopped moving. Check your connection and try again.' })); }, 60000); };
      x.upload.addEventListener('progress', moved);
      x.addEventListener('loadend', () => clearTimeout(still));
      moved();
      x.send(file);
    });
  }
  /** Checks a picture before anything is sent: PNG, JPEG or WebP, 2 MB at most. Returns its type. */
  async function checkPicture(file) {
    if (!file || file.size === 0) throw friendly({ hint: 'NO_FILE', message: 'Choose a picture first.' });
    if (file.size > MAX_PICTURE) throw friendly({ hint: 'TOO_BIG', message: 'The picture is larger than 2 MB. Please choose a smaller one.' });
    const mime = await sniff(file);
    if (!PICTURES.includes(mime)) throw friendly({ hint: 'BAD_FILE_TYPE', message: 'Please choose a PNG, JPG or WebP picture.' });
    return mime;
  }
  /** Checks a private file before anything is sent. A CV must be PDF or Word; other files may also be JPG or PNG. */
  async function checkFile(file, kind) {
    if (!file || file.size === 0) throw friendly({ hint: 'NO_FILE', message: 'Choose a file first.' });
    if (file.size > MAX_FILE) throw friendly({ hint: 'TOO_BIG', message: file.name + ' is larger than 5 MB.' });
    const mime = await sniff(file);
    if (!fileTypes(kind).includes(mime)) {
      throw friendly({ hint: 'BAD_FILE_TYPE', message: kind === 'cv' ? 'Please upload your CV as a PDF or Word (.docx) file.' : file.name + ': please use PDF, Word (.docx), JPG or PNG.' });
    }
    return mime;
  }
  /** A logo, company picture or profile photo, in the person's own public folder. Returns { path, url }. */
  async function uploadPicture(file, onProgress) {
    if (!signedIn()) throw friendly({ message: 'AUTH_REQUIRED' });
    const mime = await checkPicture(file);
    const path = currentUser.id + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 6) + '-' + safeName(file, 'picture');
    await putObject(MEDIA, path, file, mime, onProgress);
    return { path, url: projectUrl() + '/storage/v1/object/public/' + MEDIA + '/' + path };
  }
  /** Removes a picture that was uploaded but not used (storage refuses if a page shows it). */
  async function removePicture(path) {
    try { await client().storage.from(MEDIA).remove([path]); } catch (e) { /* best effort */ }
  }
  /** A private file (CV, certificate, portfolio, job or company document), uploaded and recorded. */
  async function uploadFile(file, kind, onProgress) {
    if (!signedIn()) throw friendly({ message: 'AUTH_REQUIRED' });
    const mime = await checkFile(file, kind);
    const path = currentUser.id + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 6) + '-' + safeName(file, kind);
    await putObject(BUCKET, path, file, mime, onProgress);
    try { return await call('register_document', { p_path: path, p_file_name: file.name.slice(0, 200), p_mime: mime, p_size: file.size, p_kind: kind }); }
    catch (err) { await client().storage.from(BUCKET).remove([path]).catch(() => {}); throw err; }
  }
  const uploadCv = (file, onProgress) => uploadFile(file, 'cv', onProgress);
  async function openDocument(id) {
    // The tab is opened at the press itself: phones block one that opens only after the answer has arrived.
    const tab = window.open('', '_blank');
    try {
      if (tab) { tab.opener = null; tab.document.title = 'Opening the file'; tab.document.body.textContent = 'Opening the file…'; }
      const path = await call('document_path', { p_id: id });
      const { data, error } = await client().storage.from(BUCKET).createSignedUrl(path, 60);
      if (error || !data) throw friendly({ hint: 'NOT_FOUND', message: 'The file could not be opened. Please try again.' });
      if (tab && !tab.closed) tab.location.replace(data.signedUrl);
      else toast('The file is ready.', 'gold', 30000, { action: { label: 'Open the file', onClick: () => window.open(data.signedUrl, '_blank', 'noopener,noreferrer') } });
    } catch (err) { if (tab) tab.close(); throw err; }
  }
  async function deleteDocument(id) {
    const path = await call('delete_my_document', { p_id: id });
    await client().storage.from(BUCKET).remove([path]).catch(() => {});
  }

  /* ── Payments ── */
  async function payOnline(paymentId) {
    const { data, error } = await client().functions.invoke('payments', { body: { action: 'checkout', payment_id: paymentId } });
    if (error || !data || !data.link) {
      let msg = 'Online payment is not available right now. Please pay by arrangement on WhatsApp.';
      if (error && error.name === 'FunctionsFetchError') msg = 'The payment page could not be opened, so nothing was paid. Check your connection and try again.';
      try { const body = error && error.context && await error.context.json(); if (body && body.error && body.code !== 'DATABASE') msg = body.error; } catch (e) { /* keep msg */ }
      throw friendly({ hint: 'ONLINE_OFF', message: msg });
    }
    GHJAnalytics.paying({ id: paymentId }, 'modempay');
    window.location.href = data.link;
    await GHJFeedback.leaving();
  }
  async function checkOnline(paymentId) {
    const { data, error } = await client().functions.invoke('payments', { body: { action: 'check', payment_id: paymentId } });
    if (error && error.context && error.context.status === 429) throw friendly({ hint: 'TOO_MANY', message: 'You have checked this many times. If you have paid, it is added by itself within about 10 minutes: please do not pay twice.' });
    if (error) throw friendly({ hint: 'CHECK_FAILED', message: 'ModemPay is slow to answer. If you have paid, it is added by itself within about 10 minutes: please do not pay twice.' });
    GHJAnalytics.paymentChecked(data);
    return data;
  }
  /** Opens WhatsApp to arrange payment for an order, quoting its code. The administrator confirms it afterwards. */
  function payOnWhatsApp(order) {
    GHJAnalytics.paying(order, 'arranged_on_whatsapp');
    const text = 'Hello GamHub Jobs, I would like to pay for ' + order.label + ' (' + order.listing_type + ').\n' +
      'Order code: ' + order.code + '\nAmount: ' + order.currency + ' ' + Number(order.amount).toLocaleString() +
      '\nAccount: ' + ((typeof currentUser !== 'undefined' && currentUser && currentUser.email) || '');
    window.open('https://wa.me/2206371941?text=' + encodeURIComponent(text), '_blank', 'noopener,noreferrer');
  }

  window.GHJPlatform = {
    call, settings, account, signedIn, friendly, loadDatabaseJobs, loadDirectory, jobForBoard, load, find, fetchJobs, companyJobs, extend, browse, moreButton, jobNumbers, isWhole, listState,
    countJobs: async (groups) => { const { data, error } = await client().rpc('count_jobs', { p: groups }); if (error) throw dbError(error, 'count_jobs'); return data; },
    resetAccount: () => { accountCache = null; },
    submitJob: (formPayload, extra) => call('submit_job', { p: Object.assign(jobFromForm(formPayload), extra || {}) }),
    saveCompany: (formPayload, media) => call('save_my_company', { p: companyFromForm(formPayload, media) }),
    saveTalent: async (formPayload, media) => {
      const waiting = (((await account(true)) || {}).talent || {}).pending_change || {};   // a new photo that still waits for review is kept
      return call('save_my_talent_profile', { p: talentFromForm(formPayload, media && media.photo_url ? media : { photo_url: waiting.photo_url }) });
    },
    requestUpdate: (type, message) => call('request_service', { p_service: 'update_' + type, p_message: message }),
    uploadCv, uploadFile, uploadPicture, removePicture, checkPicture, checkFile, openDocument, deleteDocument, payOnline, checkOnline, payOnWhatsApp,
    createOrder: (type, plan) => call('create_payment_order', { p_type: type, p_plan: plan, p_target: null }),
    _map: { jobFromForm, companyFromForm, talentFromForm, isoDeadline },
  };
})();
