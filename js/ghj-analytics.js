/* ============================================================
   GAMHUB JOBS — ANALYTICS  (js/ghj-analytics.js)
   The only file that talks to Google Analytics 4. Events, their
   parameters and the reports built on them: docs/ANALYTICS.md.

   Rules:
   • Nothing is loaded or sent before the visitor chooses "Allow".
   • Never a name, email address, phone number, message, file or CV text.
   • "Clicked" and "completed" are different events. Completed ones come
     from the database's own answer (done), and money and publication
     from claim_my_analytics(), which hands each result out only once.
   • Only gamhubjobs.com reports. Elsewhere events stay in dataLayer.
   ============================================================ */
window.GHJAnalytics = (function () {
  'use strict';

  const ID = 'G-580JW974JZ';
  const LIVE = ['gamhubjobs.com', 'www.gamhubjobs.com'].includes(location.hostname);
  const CONSENT_KEY = 'folio_cookie_consent';   // written by acceptCookies() and declineCookies() in script.js
  const ONCE_KEY = 'ghj_analytics_once';
  const TEAM_KEY = 'ghj_analytics_team';
  const CAMPAIGN = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id', 'gclid', 'fbclid', 'ttclid'];
  // Coming back from these is part of the same visit, not a new source of traffic.
  const OWN_STEPS = /(^|\.)(modempay\.com|accounts\.google\.com|supabase\.co|gamhubjobs\.com)$/;

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  const gtag = (...a) => window.gtag(...a);
  const read = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private window */ } };

  // The address this visit began with: it holds the campaign, and the site changes the address as people move.
  const landing = { search: location.search, referrer: document.referrer };
  let on = false, loaded = false, pageDue = false, timer = null, lastPath = null, lastUrl = '';
  let queue = [];

  /* ── What may be sent ── */
  /** Typed text can hold anything: anything like an email address or phone number is dropped. */
  function safe(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
    if (typeof v === 'boolean') return v ? 'yes' : 'no';
    if (v === null || v === undefined) return undefined;
    const s = String(v).replace(/\s+/g, ' ').trim().slice(0, 100);
    if (!s) return undefined;
    return /@|(?:\+|00)?\d(?:[\s().-]?\d){6,}/.test(s) ? '(removed)' : s;
  }
  function clean(params) {
    const out = {};
    Object.entries(params || {}).forEach(([k, v]) => {
      if (k === 'event_category') return;        // from the old Google Analytics; GA4 has no use for it
      if (k === 'items') { out.items = v; return; }
      if (k === 'transaction_id') { out[k] = String(v); return; } // our own order code
      const s = k === 'job_id' ? String(v || '').slice(0, 100) || undefined : safe(v);   // a job's public address, which may hold a date
      if (s !== undefined) out[k] = s;
    });
    return out;
  }
  /** The page's path as reported. A talent profile's address and title carry the person's name. */
  function pagePath() {
    const view = typeof currentView === 'undefined' ? 'landing' : currentView;
    if (view === 'talent-profile') return '/talent/profile';
    if ((view === 'job-details' || view === 'company-profile') && /^\/(job|company)\/[^/]+$/.test(location.pathname)) return location.pathname;
    return (typeof VIEW_ROUTES !== 'undefined' && VIEW_ROUTES[view]) || '/' + view;
  }
  function campaign() {
    const from = new URLSearchParams(landing.search), keep = new URLSearchParams();
    CAMPAIGN.forEach((k) => { const v = from.get(k); if (v && safe(v) !== '(removed)') keep.set(k, v.slice(0, 100)); });
    const s = keep.toString();
    return s ? '?' + s : '';
  }
  function cameFrom() {
    try { const u = new URL(landing.referrer); return OWN_STEPS.test(u.hostname) ? { own: true, url: '' } : { own: false, url: u.origin + '/' }; }
    catch (e) { return { own: false, url: '' }; }
  }

  /* ── Starting and stopping ── */
  function start() {
    if (on) return;
    on = true;
    window['ga-disable-' + ID] = false;
    const ref = cameFrom();
    gtag('js', new Date());
    gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
    // Set before the tag starts, so that what Google records by itself (scrolling, time on page) has the cleaned address too.
    const base = { page_location: location.origin + pagePath() + campaign(), page_title: title(), page_referrer: ref.url };
    if (read(TEAM_KEY)) base.traffic_type = 'internal';
    gtag('set', base);
    const config = { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false };
    if (ref.own) config.ignore_referrer = true;
    if (debugging()) config.debug_mode = true;
    gtag('config', ID, config);
    if (LIVE && !document.getElementById('ghj-ga')) {
      const s = document.createElement('script');
      s.id = 'ghj-ga'; s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID;
      s.onload = () => { loaded = true; claim(); };
      document.head.appendChild(s);
    } else if (!LIVE) { loaded = true; }
  }
  /** Opening the site with ?analytics_debug=1 shows this browser's events in GA4's DebugView until the tab closes. */
  function debugging() {
    try {
      if (new URLSearchParams(landing.search).get('analytics_debug') === '1') sessionStorage.setItem('ghj_analytics_debug', '1');
      return sessionStorage.getItem('ghj_analytics_debug') === '1';
    } catch (e) { return false; }
  }
  const allowed = () => { const c = read(CONSENT_KEY); return !!c && !c.startsWith('declined'); };
  function grant() { start(); lastPath = null; pageView(); claim(); }
  function refuse() {
    on = false; queue = []; pageDue = false;
    window['ga-disable-' + ID] = true;
    try { localStorage.removeItem(ONCE_KEY); localStorage.removeItem('ghj_user_type'); } catch (e) { /* nothing kept */ }
    document.cookie.split(';').map((c) => c.split('=')[0].trim()).filter((n) => /^_ga/.test(n)).forEach((n) => {
      ['', '; domain=.gamhubjobs.com', '; domain=' + location.hostname].forEach((d) => { document.cookie = n + '=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT' + d; });
    });
  }

  /* ── Sending ── */
  function title() { return pagePath() === '/talent/profile' ? 'Talent profile | GamHub Jobs' : document.title; }
  /** Asked for on every page change; sent once the page has its new address and title, before that page's events. */
  function pageView() { if (!on) return; pageDue = true; later(); }
  function later() {
    if (timer) return;
    // A job, company or profile kept in the database has no title until it arrives, so its page view waits.
    timer = setTimeout(flush, pageDue && window.ghjEntityPending ? 300 : 0);
  }
  function flush() {
    clearTimeout(timer); timer = null;
    if (!on) { queue = []; return; }
    if (pageDue && window.ghjEntityPending) { later(); return; }
    if (pageDue) {
      pageDue = false;
      const path = pagePath();
      if (path !== lastPath) {
        const first = lastPath === null;
        const page = { page_location: location.origin + path + (first && !lastUrl ? campaign() : ''), page_title: title(),
          page_referrer: lastUrl || cameFrom().url };
        gtag('set', page);
        gtag('event', 'page_view', page);
        lastPath = path; lastUrl = page.page_location;
      }
    }
    const now = queue; queue = [];
    now.forEach(([name, params]) => gtag('event', name, params));
  }
  /** Records an event. Does nothing before the visitor allows it. */
  function track(name, params) {
    if (!on || !name) return;
    queue.push([name, clean(params)]);
    later();
  }
  /** True the first time a key is seen in this browser. */
  function once(key) {
    let seen = [];
    try { seen = JSON.parse(read(ONCE_KEY)) || []; } catch (e) { /* start again */ }
    if (seen.includes(key)) return false;
    if (on) write(ONCE_KEY, JSON.stringify(seen.concat(key).slice(-60)));
    return true;
  }

  /* ── People: only what kind of account ── */
  function user(acct) {
    if (!on) return;
    gtag('set', 'user_properties', { account_type: acct ? acct.profile.account_type : 'signed_out' });
    if (acct && acct.profile.is_admin && !read(TEAM_KEY)) { write(TEAM_KEY, '1'); gtag('set', { traffic_type: 'internal' }); }
  }

  /* ── Describing things ── */
  function job(j) {
    return j ? { job_id: j.id, job_title: j.title, job_category: j.category || j.industry, job_location: j.location, job_type: j.type,
      company: j.company, plan: j.plan || 'free' } : {};
  }
  const jobByDbId = (id) => (typeof JOB_LISTINGS === 'undefined' ? null : JOB_LISTINGS.find((j) => j._db && j._db.id === id));
  /** An order as GA4 wants it. Google has no exchange rate for the dalasi, so amount_gmd carries the exact figure. */
  function order(o) {
    const price = Number(o.amount);
    return { currency: o.currency || 'GMD', value: price, amount_gmd: (o.currency || 'GMD') === 'GMD' ? price : undefined, listing_type: o.listing_type, plan: o.plan,
      items: [{ item_id: o.listing_type + '_' + o.plan, item_name: o.label || o.plan, item_category: o.listing_type, item_variant: o.plan, price, quantity: 1 }] };
  }
  const orders = {};
  function checkout(o) {
    if (!o || !o.id) return;
    orders[o.id] = o;
    if (once('order:' + o.code)) track('begin_checkout', order(o));
  }

  /* ── Completed on the server: called by GHJPlatform.call() after the database has said yes ── */
  const isNew = (r) => !!r && r.created_at === r.updated_at;
  const DONE = {
    submit_job(a, r) {
      if (!r || !r.id || r.duplicate) return;
      const p = a.p || {};
      track('job_submitted', { job_category: p.category || p.industry, job_location: p.location, plan: r.plan, status: r.status, files: (p.attachments || []).length });
      if (r.order) checkout(r.order);
      else if (r.plan && r.plan !== 'free') track('job_credit_used', { plan: r.plan });
    },
    update_my_job: () => track('job_updated'),
    close_my_job: () => track('job_closed'),
    delete_my_job: () => track('job_deleted'),
    save_my_company: (a, r) => track(isNew(r) ? 'company_profile_created' : 'company_profile_updated', { industry: r && r.industry }),
    save_my_talent_profile: (a, r) => track(isNew(r) ? 'talent_profile_created' : 'talent_profile_updated', { category: r && r.category }),
    set_my_talent_visibility: (a) => track('talent_visibility_changed', { visible: a.p_visible }),
    apply_to_job: (a) => track('application_submitted', Object.assign(job(jobByDbId(a.p_job)), { cover_letter: !!a.p_cover_letter })),
    withdraw_my_application: () => track('application_withdrawn'),
    get_job_applicants: () => track('applicants_viewed'),
    set_application_status: (a) => track('application_status_set', { status: a.p_status }),
    contact_talent: () => track('talent_message_sent'),
    register_document: (a) => track('file_uploaded', { file_kind: a.p_kind }),
    request_service: (a) => track('service_requested', { service: a.p_service }),
    report_content: (a) => track(a.p_type === 'post' ? 'discovery_post_report' : 'content_reported', { content_type: a.p_type, reason: a.p_reason }),
    submit_tiktok: (a, r) => track('tiktok_submission_completed', { category: r && r.category, status: r && r.status }),
    submit_post: (a) => track('discovery_post_submitted', { post_kind: a.p && a.p.kind, category: a.p && a.p.category }),
    add_discover_comment: () => track('discovery_post_comment'),
    use_talent_credit: (a, r) => track('contributor_credit_redeemed', { plan: r && r.plan }),
    update_my_account: (a) => { if (a.p && a.p.account_type) track('account_type_set', { account_type: a.p.account_type }); },
    create_payment_order: (a, r) => checkout(r),
    get_my_payments: (a, r) => ((r && r.payments) || []).forEach((p) => { orders[p.id] = p; }),
    cancel_my_payment: (a) => track('order_cancelled', orders[a.p_id] ? order(orders[a.p_id]) : {}),
  };
  function done(fn, args, result) { try { if (on && DONE[fn]) DONE[fn](args || {}, result); } catch (e) { /* never in the way */ } }
  /** Refused or failed: the action and the database's short code, never the text. */
  const WATCHED = ['submit_job', 'save_my_company', 'save_my_talent_profile', 'apply_to_job', 'create_payment_order', 'contact_talent'];
  function failed(fn, code) { if (WATCHED.includes(fn)) track('action_failed', { action: fn, error_code: code }); }

  /* ── Payments ── */
  /** On the way to pay. Sent at once: the browser is about to leave for ModemPay. */
  function paying(o, how) {
    const known = o && o.amount ? o : orders[o && o.id];
    track('add_payment_info', Object.assign(known ? order(known) : {}, { payment_type: how }));
    flush();
  }
  function paymentChecked(r) {
    if (!r) return;
    if (r.result === 'paid' || r.result === 'already_paid') claim();
    else track('payment_not_confirmed', { reason: r.waiting ? 'processing' : 'not_paid' });
  }

  /** Confirmed payments, refunds and published listings that were never reported. The database marks each one as it hands
      it over, so a refresh, a second visit or another device cannot count it again (database/supabase/13_analytics.sql). */
  let claiming = false;
  async function claim() {
    const p = window.GHJPlatform;
    if (!on || !loaded || claiming || !p || !p.signedIn()) return;
    claiming = true;
    try {
      const list = await p.call('claim_my_analytics');
      (Array.isArray(list) ? list : []).forEach((x) => {
        if (x.kind === 'purchase') {
          track('purchase', Object.assign({ transaction_id: x.code, payment_type: x.provider === 'modempay' ? 'modempay' : 'arranged' }, order(x)));
          if (x.listing_type !== 'job') track('plan_activated', { listing_type: x.listing_type, plan: x.plan });
          if (x.job_posts > 0) track('job_credits_added', { plan: x.plan, credits: x.job_posts });
        } else if (x.kind === 'refund') track('refund', Object.assign({ transaction_id: x.code }, order(x)));
        else if (x.kind === 'job') track('job_published', { job_category: x.category, job_location: x.location, plan: x.plan });
        else if (x.kind === 'company') track('company_published', { industry: x.category, plan: x.plan });
        else if (x.kind === 'talent') track('talent_profile_published', { category: x.category, plan: x.plan });
      });
      // What a reviewer decided about shared videos, and credits earned (database/supabase/16_discover.sql)
      const news = await p.call('claim_my_discover_analytics');
      (Array.isArray(news) ? news : []).forEach((x) => {
        if (x.kind === 'video_approved') track('tiktok_submission_approved', { category: x.what });
        else if (x.kind === 'video_rejected') track('tiktok_submission_rejected', { category: x.what });
        else if (x.kind === 'credit') { track('contributor_reward_milestone_reached', { milestone: Number(x.what) }); track('contributor_credit_issued', { milestone: Number(x.what) }); }
        else if (x.kind === 'level') track('contributor_badge_earned', { badge: x.what });
      });
    } catch (e) { /* the next visit asks again */ }
    claiming = false;
  }

  /* ── Listening to the page ── */
  const FORMS = { 'post-job-form': 'post_job', 'add-company-form': 'add_company', 'tp-page-form': 'talent_profile', 'ghj-panel-signup': 'sign_up' };
  const begun = {};
  document.addEventListener('input', (e) => {
    if (!on || e.target !== document.activeElement) return;   // typed by the person, not filled in from a draft
    const box = e.target.closest(Object.keys(FORMS).map((id) => '#' + id).join(','));
    const form = box && FORMS[box.id];
    if (!form || begun[form]) return;
    begun[form] = true;
    track(form === 'sign_up' ? 'sign_up_started' : 'submission_started', form === 'sign_up' ? {} : { form });
  }, true);
  /** Where a link leads: only the kind and the site, never the address itself (a WhatsApp link holds the message). */
  function outbound(url) {
    let u; try { u = new URL(url, location.href); } catch (e) { return; }
    if (u.protocol === 'mailto:') return track('contact_click', { method: 'email' });
    if (u.protocol === 'tel:') return track('contact_click', { method: 'phone' });
    if (!/^https?:$/.test(u.protocol) || u.host === location.host || /(^|\.)supabase\.co$/.test(u.hostname)) return;
    if (/(^|\.)(wa\.me|whatsapp\.com)$/.test(u.hostname)) return track('contact_click', { method: 'whatsapp' });
    track('outbound_click', { link_domain: u.hostname });
  }
  document.addEventListener('click', (e) => { const a = on && e.target.closest && e.target.closest('a[href]'); if (a) outbound(a.href); }, true);
  const open = window.open;
  window.open = function (url) { if (on && url) { try { outbound(String(url)); } catch (e) { /* open it anyway */ } } return open.apply(window, arguments); };
  document.addEventListener('ghj:view', pageView);
  window.addEventListener('pagehide', flush);

  if (allowed()) document.addEventListener('DOMContentLoaded', () => { start(); pageView(); });

  return { track, once, grant, refuse, user, job, done, failed, checkout, paying, paymentChecked, claim, isOn: () => on };
})();
