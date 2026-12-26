/* ============================================================
   SEO MANAGER — Google SEO maintenance system
   seo-manager.js

   What this file does:
     • Keeps <title>, meta description, canonical link, and
       Open Graph / Twitter tags in sync with whichever "page"
       (view) the user is currently on.
     • Injects JobPosting structured data (JSON-LD) when a job
       page opens, and Organization structured data when a
       company profile opens — both required for Google's rich
       result / Google for Jobs eligibility.
     • Sets lightweight meta tags (no JSON-LD) for Talent Board
       profiles — deliberately no Person schema, to avoid
       publishing candidate PII into structured data that
       scrapers specifically target.

   How it's wired in (non-invasive):
     • showView(id)          → GHJSEO.applyView(id)
     • openJobPage(job)       → GHJSEO.applyJob(job)   [called
       just before showView('job-details'), so applyView() skips
       'job-details' and doesn't clobber it — see APPLY_SKIP]
     • openCompanyProfile()   → GHJSEO.applyCompany(company)
     • tbOpenProfilePage()    → GHJSEO.applyProfile(profile)
   Every call site is a single guarded line:
       if (typeof GHJSEO !== 'undefined') GHJSEO.applyX(...);
   Deleting this file + those four lines fully removes the
   system with zero effect on app behaviour.

   Known limitation: the pages are drawn in the browser from one
   index.html, so search engines see these tags only after running
   the page's code (Google does). Every main page and every job,
   company and talent profile has its own address and canonical link;
   sitemap.xml (build.mjs) lists the public ones.
   ============================================================ */
const GHJSEO = (() => {
  const SITE_URL  = 'https://www.gamhubjobs.com'; // update here if the live domain differs
  const SITE_NAME = 'GamHub Jobs';
  const DEFAULT_TITLE = "GamHub Jobs — Gambia's #1 Career Platform";
  const DEFAULT_DESC  = "Find jobs in The Gambia, apply with your CV and follow your applications. Employers post jobs, list their company and find people on the Talent Board. Free to start.";
  const DEFAULT_IMAGE = SITE_URL + '/assets/social-card.png';

  // Views with an entity-specific apply*() call (job/company/talent
  // profile) — applyView() must NOT touch meta for these; the
  // dedicated call already ran immediately before showView().
  const APPLY_SKIP = ['job-details', 'company-profile', 'talent-profile'];

  // Static per-view copy for every other view. Used only for the tab
  // title/description/canonical — see the limitation note above.
  const VIEW_META = {
    'landing':       { title: DEFAULT_TITLE, desc: DEFAULT_DESC, path: '/' },
    'job-search':    { title: "Find Jobs in The Gambia | GamHub Jobs", desc: "Search live job listings across Banjul, Serrekunda, Kanifing and all of The Gambia. Filter by category, location and job type.", path: '/job-search' },
    'discover':      { title: "Discover Jobs, Companies, Talent and Career Videos | GamHub Jobs", desc: "One page of open jobs, companies, talent, career advice and useful TikTok videos, ordered by what you care about.", path: '/discover' },
    'companies':     { title: "Companies Hiring in The Gambia | GamHub Jobs", desc: "Browse Gambian employers with open positions on GamHub Jobs.", path: '/companies' },
    'talent-board':  { title: "Talent Board — Find Candidates in The Gambia | GamHub Jobs", desc: "Browse Gambian job seeker profiles, or list yourself for employers to find.", path: '/talent-board' },
    'coverletter':   { title: "Free Cover Letter Generator | GamHub Jobs", desc: "Write a professional cover letter in minutes with GamHub Jobs' free cover letter builder.", path: '/cover-letter' },
    'wizard':        { title: "Free CV Builder | GamHub Jobs", desc: "Build a professional CV in minutes with GamHub Jobs' free CV builder, made for the Gambian job market.", path: '/cv-builder' },
    'builder':       { title: "CV Builder | GamHub Jobs", desc: "Build a professional CV in minutes with GamHub Jobs.", path: '/cv-builder' },
    'preview':       { title: "CV Preview | GamHub Jobs", desc: "Preview and download your professional CV from GamHub Jobs.", path: '/cv-builder' },
    'employer':      { title: "Post a Job in The Gambia | GamHub Jobs", desc: "Reach Gambian job seekers — post a free, Standard or Premium job listing on GamHub Jobs.", path: '/post-a-job' },
    'career-guide':  { title: "Career Guide | GamHub Jobs", desc: "Explore careers, follow step-by-step roadmaps, check your skills gap and get practical career guidance for The Gambia and Africa.", path: '/career-guidance' },
    // Job-integrated practice (/job/<id>?practice=interview). interview-prep.js
    // replaces the title with the job's own; never indexed (the job page is canonical).
    'interview-prep': { title: "Practice Interview | GamHub Jobs", desc: "Practise an interview for a specific job listing on GamHub Jobs.", path: '/job-search', noindex: true },
    'privacy':       { title: "Privacy Policy | GamHub Jobs", desc: "How GamHub Jobs collects, uses and protects your data.", path: '/privacy' },
    'terms':         { title: "Terms of Service | GamHub Jobs", desc: "Terms and conditions for using GamHub Jobs.", path: '/terms' },
    'smart-search':  { title: "Smart AI Job Search | GamHub Jobs", desc: "Tell us your skills and experience and see which open jobs in The Gambia match them best.", path: '/smart-ai-search' },
    'talent-post':   { title: "List Yourself on the Talent Board | GamHub Jobs", desc: "Create a candidate profile so Gambian employers can find you on GamHub Jobs.", path: '/post-my-profile' },
    'add-company':   { title: "Add Your Company | GamHub Jobs", desc: "List your company on GamHub Jobs and start reaching Gambian job seekers.", path: '/add-company' },
    'account':       { title: "My Account | GamHub Jobs", desc: "Your GamHub Jobs account: password, sign-in and account settings.", path: '/account', noindex: true },
    'dashboard':     { title: "My Dashboard | GamHub Jobs", desc: "Your applications, CVs, jobs, company, payments and notices on GamHub Jobs.", path: '/dashboard', noindex: true },
    'admin':         { title: "Admin | GamHub Jobs", desc: "For the GamHub Jobs team.", path: '/admin', noindex: true },
    'update-job':     { title: "Update a Job | GamHub Jobs", desc: "Ask the GamHub Jobs team to change a job you posted.", path: '/post-a-job', noindex: true },
    'update-company': { title: "Update Your Company | GamHub Jobs", desc: "Ask the GamHub Jobs team to change your company page.", path: '/companies', noindex: true },
    'update-talent':  { title: "Update My Profile | GamHub Jobs", desc: "Ask the GamHub Jobs team to change your talent profile.", path: '/talent-board', noindex: true },
    'not-found':     { title: "Page Not Found | GamHub Jobs", desc: "The page you're looking for doesn't exist or may have moved.", path: '/', noindex: true },
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
  }

  function setMetaByName(name, content) {
    let el = document.querySelector(`meta[name="${name}"]`);
    if (!el) { el = document.createElement('meta'); el.setAttribute('name', name); document.head.appendChild(el); }
    el.setAttribute('content', content);
  }
  function setMetaByProp(prop, content) {
    let el = document.querySelector(`meta[property="${prop}"]`);
    if (!el) { el = document.createElement('meta'); el.setAttribute('property', prop); document.head.appendChild(el); }
    el.setAttribute('content', content);
  }
  function setCanonical(href) {
    let el = document.querySelector('link[rel="canonical"]');
    if (!el) { el = document.createElement('link'); el.setAttribute('rel', 'canonical'); document.head.appendChild(el); }
    el.setAttribute('href', href);
  }
  function setJsonLd(id, obj) {
    let el = document.getElementById(id);
    if (!obj) { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement('script');
      el.type = 'application/ld+json';
      el.id = id;
      document.head.appendChild(el);
    }
    el.textContent = JSON.stringify(obj);
  }

  function applyMeta({ title, description, url, image, type }) {
    document.title = title;
    setMetaByName('description', description);
    setCanonical(url);
    setMetaByProp('og:type', type || 'website');
    setMetaByProp('og:site_name', SITE_NAME);
    setMetaByProp('og:title', title);
    setMetaByProp('og:description', description);
    setMetaByProp('og:url', url);
    setMetaByProp('og:image', image || DEFAULT_IMAGE);
    setMetaByName('twitter:card', 'summary_large_image');
    setMetaByName('twitter:title', title);
    setMetaByName('twitter:description', description);
    setMetaByName('twitter:image', image || DEFAULT_IMAGE);
  }

  function resetToDefault() {
    applyMeta({ title: DEFAULT_TITLE, description: DEFAULT_DESC, url: SITE_URL + '/', image: DEFAULT_IMAGE });
    setJsonLd('seo-jsonld-dynamic', null);
  }

  function applyView(id) {
    if (APPLY_SKIP.includes(id)) return; // entity apply*() already ran
    const meta = VIEW_META[id];
    if (!meta) return;
    applyMeta({
      title: meta.title,
      description: meta.desc,
      url: SITE_URL + meta.path,
    });
    setMetaByName('robots', meta.noindex ? 'noindex, nofollow' : 'index, follow');
    setJsonLd('seo-jsonld-dynamic', null);
  }

  function parseDeadlineIso(deadline) {
    if (!deadline) return null;
    const d = new Date(deadline);
    return isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
  }
  function mapEmploymentType(type) {
    const map = {
      'full-time': 'FULL_TIME', 'part-time': 'PART_TIME',
      'contract': 'CONTRACTOR', 'internship': 'INTERN', 'temporary': 'TEMPORARY',
    };
    return map[String(type || '').toLowerCase().trim().replace(/\s+/g, '-')] || 'OTHER';
  }
  // Best-effort parse of free-text salary like "GMD 25,000 – 35,000 / month".
  // Returns a QuantitativeValue or null — never guesses a currency/unit
  // it isn't confident about, since a wrong baseSalary is worse than none.
  function parseSalary(salary) {
    if (!salary || !/GMD/i.test(salary)) return null;
    const nums = salary.replace(/,/g, '').match(/\d+(\.\d+)?/g);
    if (!nums || !nums.length) return null;
    const unit = /year|annum/i.test(salary) ? 'YEAR' : /week/i.test(salary) ? 'WEEK' : /day/i.test(salary) ? 'DAY' : 'MONTH';
    const value = nums.length >= 2
      ? { '@type': 'QuantitativeValue', minValue: Number(nums[0]), maxValue: Number(nums[1]), unitText: unit }
      : { '@type': 'QuantitativeValue', value: Number(nums[0]), unitText: unit };
    return { '@type': 'MonetaryAmount', currency: 'GMD', value };
  }
  function logoUrl(company) {
    if (!company) return null;
    if (company.logo) return /^https?:\/\//.test(company.logo) ? company.logo : SITE_URL + '/' + company.logo.replace(/^\//, '');
    const slug = String(company.name || company.id || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return SITE_URL + '/assets/logos/' + slug + '.png';
  }

  function applyJob(job) {
    if (!job) return;
    const url = SITE_URL + '/job/' + encodeURIComponent(job.id);
    const title = `${job.title} at ${job.company} | GamHub Jobs`;
    const description = (job.description || `${job.title} position at ${job.company} in ${job.location || 'The Gambia'}.`).slice(0, 300);
    const image = logoUrl({ logo: job.logo, name: job.company });
    applyMeta({ title, description, url, image, type: 'website' });

    const postedDate = job.postedDate; // never made up: without a real date there is no job markup
    const validThrough = parseDeadlineIso(job.deadline);
    const jsonLd = {
      '@context': 'https://schema.org/',
      '@type': 'JobPosting',
      title: job.title,
      description: esc(job.description || job.title),
      identifier: { '@type': 'PropertyValue', name: SITE_NAME, value: job.id },
      datePosted: postedDate,
      employmentType: mapEmploymentType(job.type),
      hiringOrganization: {
        '@type': 'Organization',
        name: job.company,
        sameAs: job.website || undefined,
        logo: image || undefined,
      },
      jobLocation: {
        '@type': 'Place',
        address: {
          '@type': 'PostalAddress',
          addressLocality: (job.location || '').split(',')[0].trim() || undefined,
          addressCountry: 'GM',
        },
      },
      directApply: !!(job._db && job._db.mode !== 'external'),
    };
    if (validThrough) jsonLd.validThrough = validThrough;
    if (job.type === 'Remote') jsonLd.jobLocationType = 'TELECOMMUTE';
    const salary = parseSalary(job.salary);
    if (salary) jsonLd.baseSalary = salary;

    // A closed vacancy must not be advertised to Google as an open one.
    const closed = typeof ghjJobIsClosed === 'function' && ghjJobIsClosed(job);
    setJsonLd('seo-jsonld-dynamic', closed || !postedDate ? null : jsonLd);
  }

  function applyCompany(company) {
    if (!company) return;
    const url = SITE_URL + '/company/' + encodeURIComponent(company.id);
    const title = `${company.name} — Jobs & Profile | GamHub Jobs`;
    const description = (company.description || `${company.name} on GamHub Jobs — ${company.industry || 'company'} profile, open positions and contact details.`).slice(0, 300);
    const image = logoUrl(company);
    applyMeta({ title, description, url, image, type: 'website' });

    const jsonLd = {
      '@context': 'https://schema.org/',
      '@type': 'Organization',
      name: company.name,
      url: company.website || url,
      logo: image || undefined,
      description: company.description ? esc(company.description) : undefined,
      email: company.email || undefined,
      address: company.location ? { '@type': 'PostalAddress', addressLocality: company.location.split(',')[0].trim(), addressCountry: 'GM' } : undefined,
    };
    setJsonLd('seo-jsonld-dynamic', jsonLd);
  }

  // Talent profiles: meta tags only, deliberately no JSON-LD Person
  // schema — candidate PII shouldn't be published as structured data.
  function applyProfile(profile) {
    if (!profile) return;
    const url = SITE_URL + '/talent/' + encodeURIComponent(profile.id);
    const title = `${profile.title || 'Candidate'} — Talent Board | GamHub Jobs`;
    const description = (profile.summary || `${profile.name || 'Candidate'} — ${profile.title || ''} available on GamHub Jobs' Talent Board.`).slice(0, 300);
    applyMeta({ title, description, url, type: 'website' });
    setJsonLd('seo-jsonld-dynamic', null);
  }

  return { applyView, applyJob, applyCompany, applyProfile, resetToDefault, SITE_URL };
})();
