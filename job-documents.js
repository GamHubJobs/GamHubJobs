/* ============================================================
   GAMHUB JOBS — JOB LISTING DOCUMENTS (DOWNLOAD ONLY)
   job-documents.js

   Adds a "Job Documents" section to a Job Listing (both the Job
   Detail modal and the Job Details full page), mirroring the
   existing Talent Profile document section (talent-board.js) —
   same visual language (.jd-section / .jd-apply-btn), same
   download-only behaviour, same existence-check-before-render
   safety. Preview is intentionally NOT implemented — download
   only, per product requirement.

   ── DATA STRUCTURE ────────────────────────────────────────
   Opt-in only. A job with no `documents` array (or an empty one)
   never shows the section — nothing to configure for a normal,
   document-less job posting.

     documents: [
       { file: 'job-description.pdf',   label: 'Job Description'   },
       { file: 'application-form.pdf',  label: 'Application Form'  },
       { file: 'terms-of-reference.pdf',label: 'Terms of Reference'},
     ]

   `label` is optional — falls back to a title-cased version of the
   filename. `type` (e.g. 'PDF', 'DOCX') is optional too — falls
   back to the file's extension.

   ── FILE LOCATION ─────────────────────────────────────────
   Each job's documents live in their own subfolder, keyed by the
   job's `id`, so filenames never collide across job listings:
     assets/documents/jobs/{jobId}/job-description.pdf
     assets/documents/jobs/{jobId}/application-form.pdf

   ── HOW TO ATTACH DOCUMENTS TO A JOB ──────────────────────
   1. Add a `documents` array to the job's entry in
      job-listings-data.js (see field notes there).
   2. Drop the actual files under
      assets/documents/jobs/{jobId}/ using the same filenames.
   That's it — nothing else needs to change; the section is fully
   scalable to zero, one, or many documents per job.
   ============================================================ */

/** Cache of in-flight/completed existence checks, keyed by resolved
 *  document URL, so re-opening the same job doesn't re-fetch. */
const _jdocExistsCache = new Map();

const JDOC_ICON_DOWNLOAD = `
  <svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true">
    <path d="M8 1.5v8.5M8 10l-3-3M8 10l3-3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M2 12.5v1a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-1" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
  </svg>`;

/** Minimal local HTML-escape so this file has no hard dependency on
 *  script.js's escHtml() load order — safe either way. */
function jdocEsc(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** Base assets/documents/jobs/ path — subdirectory-safe, virtual-
 *  route-safe logic (see js/ghj-router.js#getAssetBaseDir), same as
 *  tbGetAvatarHTML() / tbGetDocumentBasePath() in talent-board.js.
 *  Matters here specifically because Job detail pages now live at
 *  the canonical /job/<id> URL by default (see js/ghj-router.js) —
 *  without this, document links would 404 under a raw pathname-
 *  based resolver. */
function jdocGetBasePath() {
  const dir = (typeof GHJRouter !== 'undefined')
    ? GHJRouter.getAssetBaseDir()
    : (function () {
        const path = window.location.pathname;
        return path.endsWith('/') ? path : path.substring(0, path.lastIndexOf('/') + 1);
      })();
  return dir + 'assets/documents/jobs/';
}

/** Turns a filename into a readable fallback label when a `documents`
 *  entry doesn't specify one — "application-form.pdf" → "Application Form". */
function jdocLabelFromFilename(file) {
  const name = String(file).replace(/\.[a-zA-Z0-9]+$/, '').replace(/[-_]+/g, ' ').trim();
  if (!name) return 'Document';
  return name.replace(/\b\w/g, c => c.toUpperCase());
}

/** Resolves a display file type ('PDF', 'DOCX', …) — explicit
 *  `type` wins, otherwise derived from the file extension. */
function jdocGetFileType(file, explicitType) {
  if (explicitType && String(explicitType).trim()) return String(explicitType).trim().toUpperCase();
  const m = String(file).match(/\.([a-zA-Z0-9]+)$/);
  return m ? m[1].toUpperCase() : 'FILE';
}

/** Resolves the full list of candidate documents for a job — before
 *  existence checks are run. Opt-in only: a job with no `documents`
 *  array (or an empty one) resolves to zero entries, so the section
 *  never shows for a job that hasn't been configured with any. */
function jdocGetDocumentEntries(job) {
  if (!job || !job.id) return [];
  if (!Array.isArray(job.documents) || !job.documents.length) return [];

  const base = jdocGetBasePath();
  return job.documents
    .filter(d => d && d.file)
    .map((d, i) => {
      const file = String(d.file).trim().replace(/^\/+/, '');
      return {
        key:   'jdoc' + i,
        label: (d.label && String(d.label).trim()) || jdocLabelFromFilename(file),
        type:  jdocGetFileType(file, d.type),
        url:   base + job.id + '/' + file,
      };
    });
}

/** Checks whether a document actually exists at the resolved URL, so
 *  we never render a Download button for a missing file. Cached per
 *  URL, same HEAD → ranged-GET fallback as the Talent document check
 *  (some static hosts reject HEAD). */
function jdocDocumentExists(url) {
  if (!url) return Promise.resolve(false);
  if (_jdocExistsCache.has(url)) return _jdocExistsCache.get(url);

  const check = (async () => {
    try {
      const headRes = await fetch(url, { method: 'HEAD', cache: 'no-store' });
      if (headRes.status === 405) throw new Error('HEAD not supported');
      /* Guard against SPA-fallback hosting: a rewrite rule that
         serves index.html for any unmatched path can make a missing
         file look like a 200 OK. Reject anything that isn't really
         a document. */
      const ct = headRes.headers.get('content-type') || '';
      return headRes.ok && !ct.includes('text/html');
    } catch (e) {
      try {
        const getRes = await fetch(url, {
          method: 'GET',
          cache: 'no-store',
          headers: { Range: 'bytes=0-0' },
        });
        const ct = getRes.headers.get('content-type') || '';
        return (getRes.ok || getRes.status === 206) && !ct.includes('text/html');
      } catch (e2) {
        _jdocExistsCache.delete(url);   // no connection says nothing about the file: ask again next time
        return null;
      }
    }
  })();

  _jdocExistsCache.set(url, check);
  return check;
}

/** Suggested download filename based on the job title + document
 *  label, preserving the source file's real extension — e.g.
 *  "Frontend Developer" + "Job Description" → "Frontend-Developer-Job-Description.pdf".
 *  Never touches the actual repository filename on disk. */
function jdocGetDocumentDownloadName(job, doc) {
  const extMatch = doc.url.match(/\.([a-zA-Z0-9]+)$/);
  const ext = extMatch ? '.' + extMatch[1].toLowerCase() : '';
  const base = (job.title || job.id || 'document')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-zA-Z0-9\-_.]/g, '');
  const suffix = doc && doc.label
    ? '-' + doc.label.trim().replace(/\s+/g, '-').replace(/[^a-zA-Z0-9\-_.]/g, '')
    : '';
  return (base || 'document') + suffix + ext;
}

/** Triggers a same-origin download of a job document without ever
 *  touching or copying the file on disk. Download only — no preview. */
function jdocDownloadDocument(job, doc) {
  const link = document.createElement('a');
  link.href     = doc.url;
  link.download = jdocGetDocumentDownloadName(job, doc);
  link.rel      = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

/** Wires the Download click handler for each rendered document row,
 *  matching buttons to their document by data-jdoc-download key. */
function jdocWireButtons(job, docs, container) {
  docs.forEach(doc => {
    const btn = container.querySelector(`[data-jdoc-download="${doc.key}"]`);
    if (btn) btn.addEventListener('click', () => jdocDownloadDocument(job, doc));
  });
}

/** Populates (or hides) a Job Documents section for the given job.
 *  Takes explicit element ids so it can drive either the Job Detail
 *  modal or the Job Details full page from the same code path.
 *
 *  Always resets synchronously first so a previous job's documents
 *  can never briefly show through while the new ones are being
 *  checked (and never at all if the check loses a race against the
 *  user opening a different job — guarded via a dataset job-id stamp
 *  on the section element, mirroring tbUpdateProfileDocumentSection's
 *  _tbSelectedProfile guard). */
function jdocUpdateSection(job, sectionElId, actionsElId) {
  const sec       = document.getElementById(sectionElId);
  const actionsEl = document.getElementById(actionsElId);
  if (!sec || !actionsEl) return;

  sec.style.display = 'none';
  actionsEl.innerHTML = '';
  sec.dataset.jobId = job && job.id ? job.id : '';

  const entries = jdocGetDocumentEntries(job);
  if (!entries.length) return;

  /* While the files are being checked, show document-shaped skeleton
     rows instead of nothing (motion.js). Removed again below if none
     of the files turn out to exist. */
  if (window.GHJFeedback) {
    actionsEl.innerHTML = GHJFeedback.skeleton.docs(entries.length);
    actionsEl.setAttribute('aria-busy', 'true');
    sec.style.display = '';
  }

  Promise.all(
    entries.map(e => jdocDocumentExists(e.url).then(exists => Object.assign({}, e, { exists })))
  ).then(results => {
    /* Stale-job guard — ignore this result if the user has since
       navigated to a different job listing. */
    if (sec.dataset.jobId !== job.id) return;
    if (results.every(r => r.exists === null)) {
      actionsEl.removeAttribute('aria-busy');
      sec.style.display = '';
      actionsEl.replaceChildren(GHJFeedback.state({ variant: 'error', icon: 'wifiOff', compact: true, title: 'The documents could not be loaded', text: 'Check your connection.',
        actions: [{ label: 'Try again', primary: true, onClick: () => jdocUpdateSection(job, sectionElId, actionsElId) }] }));
      return;
    }

    actionsEl.removeAttribute('aria-busy');
    const available = results.filter(r => r.exists);
    if (!available.length) {
      actionsEl.innerHTML = '';
      sec.style.display = 'none';
      return;
    }

    actionsEl.innerHTML = available.map(doc => `
      <div class="jdoc-item">
        <div class="jdoc-item-info">
          <span class="jdoc-item-label">${jdocEsc(doc.label)}</span>
          <span class="jdoc-item-type">${jdocEsc(doc.type)}</span>
        </div>
        <button type="button" class="jd-apply-btn jd-apply-btn-primary jdoc-btn-sm" data-jdoc-download="${jdocEsc(doc.key)}">
          ${JDOC_ICON_DOWNLOAD} Download
        </button>
      </div>
    `).join('');

    jdocWireButtons(job, available, actionsEl);
    sec.style.display = '';
  });
}
