/* ============================================================
   GAMHUB JOBS — PLATFORM DATA LAYER  (js/ghj-platform.js)
   The one place the site talks to the database functions added in
   database/supabase/07–09 and the Edge Functions in supabase/functions.
   Every rule (who may do what, prices, credits) is enforced by the
   database: this file only asks, and turns refusals into sentences.

   Existing features keep working without it: if Supabase is
   unreachable, or a switch is off, the WhatsApp workflows still run.
   ============================================================ */
(function () {
  'use strict';

  const BUCKET = 'private-documents';
  const MAX_FILE = 5 * 1024 * 1024;
  const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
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
    if (/Failed to fetch|NetworkError|network/i.test(message)) { message = 'GamHub Jobs could not be reached. Check your connection and try again.'; }
    const e = new Error(message);
    e.code = /COOLDOWN_ACTIVE/.test((error && error.message) || '') ? 'FREE_LIMIT' : code;
    return e;
  }

  async function call(fn, args) {
    const db = client();
    if (!db) throw friendly({ message: 'Failed to fetch' });
    const { data, error } = await db.rpc(fn, args || {});
    if (error) throw friendly(error);
    return data;
  }

  /** Switches set by an administrator. Readable without signing in. Defaults keep today's behaviour. */
  async function settings(force) {
    if (settingsCache && !force) return settingsCache;
    const defaults = { platform_submissions: true, whatsapp_submissions: true, platform_applications: true,
      online_payments: false, manual_payments: true, admin_mfa_required: false, email_notices: true };
    const db = client();
    if (!db) return defaults;
    try {
      const { data, error } = await db.from('app_settings').select('key,value');
      if (error || !Array.isArray(data)) return defaults;
      settingsCache = Object.assign({}, defaults);
      data.forEach((r) => { settingsCache[r.key] = r.value === true; });
      return settingsCache;
    } catch (err) { return defaults; }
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
      industry: p.industry, category: p.industry, website: p.website || null, apply_url: p.apply_url || null, perks: perksText(p.perks),
      plan: p.plan || 'free', application_mode: 'both' };
  }
  function companyFromForm(p) {
    const extra = [p.founded ? 'Founded: ' + p.founded : '', p.social ? 'Social: ' + p.social : ''].filter(Boolean).join('\n');
    return { name: p.name, industry: p.industry, location: p.location, email: p.email, website: p.website || null,
      size: p.size, description: [p.description, extra].filter(Boolean).join('\n\n') };
  }
  function talentFromForm(p) {
    const years = parseInt(String(p.experience || '').replace(/[^0-9]/g, ''), 10);
    return { full_name: p.name, headline: p.title, category: p.category, location: p.location, bio: p.summary,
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
      industry: j.industry || '', type: j.type || 'Full-Time', salary: j.salary || '', experience: j.experience || '', plan: j.plan,
      deadline: date ? date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '',
      logo: j.logo_url || '', website: j.website || '', email: j.email || '', applyLink: j.apply_url || '',
      applyInfo: j.apply_url ? 'Apply using the link below.' : (j.email ? 'Apply on GamHub Jobs, or email ' + j.email + '.' : ''),
      description: j.description || '', requirements: j.requirements || '', perks: j.perks || '',
      postedDate: (j.submitted_at || '').slice(0, 10), featured: !!j.featured,
      // Closed by the employer or past its listing period: off the list, but its page stays and says Closed.
      expired: !!j.closed_at || (!!j.expires_at && new Date(j.expires_at) <= new Date()),
      _db: { id: j.id, mode: j.application_mode, closed: !!j.closed_at, expiresAt: j.expires_at },
    };
  }

  /** Approved jobs from the database, added beside the listings in job-listings-data.js (which stay as they are). */
  async function loadDatabaseJobs() {
    const db = client();
    if (!db || typeof JOB_LISTINGS === 'undefined') return 0;
    try {
      const { data, error } = await db.from('jobs').select(JOB_COLUMNS).eq('approved', true).eq('rejected', false)
        .not('slug', 'is', null).order('submitted_at', { ascending: false }).limit(500);
      if (error || !Array.isArray(data)) return 0;
      let added = 0;
      data.forEach((j) => {
        if (JOB_LISTINGS.some((x) => String(x.id) === j.slug)) return;
        JOB_LISTINGS.push(jobForBoard(j)); added++;
      });
      return added;
    } catch (err) { return 0; }
  }

  /* ── Files ── */
  async function sniff(file) {
    const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
    if (head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46) return 'application/pdf';
    if (head[0] === 0x50 && head[1] === 0x4b && /\.docx$/i.test(file.name)) return DOCX;
    return null;
  }
  async function uploadCv(file) {
    if (!signedIn()) throw friendly({ message: 'AUTH_REQUIRED' });
    if (!file || file.size === 0) throw friendly({ hint: 'NO_FILE', message: 'Choose a file first.' });
    if (file.size > MAX_FILE) throw friendly({ hint: 'TOO_BIG', message: 'The file is larger than 5 MB.' });
    const mime = await sniff(file);
    if (!mime) throw friendly({ hint: 'BAD_FILE_TYPE', message: 'Please upload your CV as a PDF or Word (.docx) file.' });
    const safe = file.name.replace(/[^A-Za-z0-9._-]+/g, '-').slice(-80) || 'cv';
    const path = currentUser.id + '/' + Date.now() + '-' + safe;
    const store = client().storage.from(BUCKET);
    const up = await store.upload(path, file, { contentType: mime, upsert: false });
    if (up.error) throw friendly({ hint: 'UPLOAD_FAILED', message: up.error.message || 'The upload failed. Please try again.' });
    try { return await call('register_document', { p_path: path, p_file_name: file.name.slice(0, 200), p_mime: mime, p_size: file.size, p_kind: 'cv' }); }
    catch (err) { await store.remove([path]).catch(() => {}); throw err; }
  }
  async function openDocument(id) {
    const path = await call('document_path', { p_id: id });
    const { data, error } = await client().storage.from(BUCKET).createSignedUrl(path, 60);
    if (error || !data) throw friendly({ hint: 'NOT_FOUND', message: 'The file could not be opened.' });
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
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
      try { const body = error && error.context && await error.context.json(); if (body && body.error) msg = body.error; } catch (e) { /* keep msg */ }
      throw friendly({ hint: 'ONLINE_OFF', message: msg });
    }
    window.location.href = data.link;
  }
  async function checkOnline(paymentId) {
    const { data, error } = await client().functions.invoke('payments', { body: { action: 'check', payment_id: paymentId } });
    if (error) throw friendly({ hint: 'CHECK_FAILED', message: 'Could not check the payment yet. Try again in a minute.' });
    return data;
  }
  /** Opens WhatsApp to arrange payment for an order, quoting its code. The administrator confirms it afterwards. */
  function payOnWhatsApp(order) {
    const text = 'Hello GamHub Jobs, I would like to pay for ' + order.label + ' (' + order.listing_type + ').\n' +
      'Order code: ' + order.code + '\nAmount: ' + order.currency + ' ' + Number(order.amount).toLocaleString() +
      '\nAccount: ' + ((typeof currentUser !== 'undefined' && currentUser && currentUser.email) || '');
    window.open('https://wa.me/2206371941?text=' + encodeURIComponent(text), '_blank', 'noopener,noreferrer');
  }

  window.GHJPlatform = {
    call, settings, account, signedIn, friendly, loadDatabaseJobs, jobForBoard,
    resetAccount: () => { accountCache = null; },
    submitJob: (formPayload) => call('submit_job', { p: jobFromForm(formPayload) }),
    saveCompany: (formPayload) => call('save_my_company', { p: companyFromForm(formPayload) }),
    saveTalent: (formPayload) => call('save_my_talent_profile', { p: talentFromForm(formPayload) }),
    uploadCv, openDocument, deleteDocument, payOnline, checkOnline, payOnWhatsApp,
    createOrder: (type, plan) => call('create_payment_order', { p_type: type, p_plan: plan, p_target: null }),
    _map: { jobFromForm, companyFromForm, talentFromForm, isoDeadline },
  };
})();
