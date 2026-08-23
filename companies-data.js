/* ============================================================
   COMPANY LISTINGS — MASTER COMPANY DATA
   companies-data.js

   ★ EDIT THIS FILE TO MANAGE COMPANIES ★

   This is the ONLY place company information lives. Every
   company shown on the Companies directory, on company profile
   pages, and referenced by jobs on the Job Search Board comes
   from this one array: `companyListings`.

   This file must load BEFORE job-listings-data.js (see the
   <script> order in index.html) because job-listings-data.js
   looks up each job's company in `companyListings` by id to
   build the enriched job objects the rest of the app uses.

   ── HOW TO ADD A COMPANY ──────────────────────────────────
   Copy any object below, paste it as a new entry, and fill in
   the fields. `id` must be unique, kebab-case, and should match
   the company's logo filename (see "logo" below). Nothing else
   in the app needs to change — the Companies directory, company
   profile page, and any job that sets this id as its
   `companyId` will pick it up automatically.

   ── HOW TO UPDATE A COMPANY ───────────────────────────────
   Find the object by its `id` and edit any field directly.
   Every job linked via `companyId` updates automatically —
   there is nowhere else to change a company's name, logo,
   description, contact info, etc.

   ── HOW TO DELETE A COMPANY ───────────────────────────────
   Remove its object from this array. Note: any job in
   job-listings-data.js whose `companyId` still points to the
   deleted id will fall back to a generic placeholder (blank
   name/logo) rather than break — but you should also remove or
   reassign those jobs so nothing goes stale. Search
   job-listings-data.js for the id to find them.

   ── FIELD NOTES ───────────────────────────────────────────
     id          — unique, kebab-case, permanent (job entries
                   and ?company= share links reference it).
     logo        — full image URL/path to use as-is. Leave ''
                   to auto-resolve from assets/logos/{id}.png
                   (falls back to .jpg, then .webp, then
                   initials if none exist). This is the SAME
                   image used on that company's job cards.
     social      — optional, e.g. { linkedin: '...', facebook:
                   '...', twitter: '...', instagram: '...' }.
                   Only keys you set are shown.
     size        — e.g. '11–50 employees'.
     founded     — e.g. '2019'.
     featured    — set to true once a Premium Company Listing
                   has been paid for (same manual process as
                   Premium Job Listings). Adds a "★ Featured"
                   tag and sorts the company above non-featured
                   ones in the directory.

   Every field is optional except id/name — the Companies
   directory and profile page only render sections/fields that
   are actually present.
   ============================================================ */

const companyListings = [
  {
    id: 'gamtech-solutions',
    name: 'GamTech Solutions',
    description: '',
    logo: '',
    industry: 'IT & Tech',
    location: 'Banjul, Gambia',
    email: 'careers@gamtech.gm',
    phone: '',
    website: 'https://gamtech.gm',
    social: {},
    size: '',
    founded: '',
    featured: false,
  },
  {
    id: 'atlantic-media-group',
    name: 'Atlantic Media Group',
    description: '',
    logo: '',
    industry: 'Marketing',
    location: 'Serekunda, Gambia',
    email: 'hr@atlanticmedia.gm',
    phone: '',
    website: 'https://atlanticmedia.gm',
    social: {},
    size: '',
    founded: '',
    featured: false,
  },
  {
    id: 'trust-bank-gambia',
    name: 'Trust Bank Gambia',
    description: '',
    logo: '',
    industry: 'Finance',
    location: 'Banjul, Gambia',
    email: 'recruitment@trustbank.gm',
    phone: '',
    website: 'https://trustbank.gm',
    social: {},
    size: '',
    founded: '',
    featured: false,
  },
  {
    id: 'saul-creative-studio',
    name: 'Saul Creative Studio',
    description: '',
    logo: '',
    industry: 'Design',
    location: 'Bakau, Gambia',
    email: 'hello@saulcreative.gm',
    phone: '',
    website: 'https://saulcreative.gm',
    social: {},
    size: '',
    founded: '',
    featured: false,
  },
  {
    id: 'actionaid-gambia',
    name: 'ActionAid Gambia',
    description: '',
    logo: '',
    industry: 'NGO',
    location: 'Banjul, Gambia',
    email: 'gambia@actionaid.org',
    phone: '',
    website: 'https://actionaid.org/gambia',
    social: {},
    size: '',
    founded: '',
    featured: false,
  },
  {
    id: 'sos-childrens-village-gambia',
    name: "SOS Children's Village The Gambia",
    description: 'SOS Children\'s Village Bakoteh sits about 20km from Banjul and consists of twelve family houses providing homes for up to 120 children. The site also includes the SOS Hermann Gmeiner Technical Senior School, a higher secondary school opened in 1990.',
    logo: 'https://sosschool.gm/assets/img/sosgambia.jpg',
    industry: 'NGO',
    location: 'Bakoteh, Serrekunda, Gambia',
    email: '',
    phone: '+220 302 6135',
    website: 'http://www.sosgambia.org/',
    social: {},
    size: '',
    founded: '',
    featured: false,
  },
  {
    id: 'gamcel-telecommunications',
    name: 'Gamcel Telecommunications',
    description: '',
    logo: '',
    industry: 'IT & Tech',
    location: 'Brikama, Gambia',
    email: 'jobs@gamcel.gm',
    phone: '',
    website: 'https://gamcel.gm',
    social: {},
    size: '',
    founded: '',
    featured: false,
  },
  {
    id: 'kairaba-beach-hotel',
    name: 'Kairaba Beach Hotel',
    description: '',
    logo: '',
    industry: 'Hospitality',
    location: 'Kololi, Gambia',
    email: 'marketing@kairababeach.gm',
    phone: '',
    website: 'https://kairababeach.gm',
    social: {},
    size: '',
    founded: '',
    featured: false,
  },
  {
    id: 'qcell-gambia',
    name: 'QCell Gambia',
    description: '',
    logo: '',
    industry: 'IT & Tech',
    location: 'Banjul, Gambia',
    email: 'internships@qcell.gm',
    phone: '',
    website: 'https://qcell.gm',
    social: {},
    size: '',
    founded: '',
    featured: false,
  },
  {
    id: 'gambia-revenue-authority',
    name: 'Gambia Revenue Authority',
    description: '',
    logo: '',
    industry: 'Government',
    location: 'Banjul, Gambia',
    email: 'hr@gra.gm',
    phone: '',
    website: 'https://gra.gm',
    social: {},
    size: '',
    founded: '',
    featured: false,
  },
  {
    id: 'rvth-royal-victoria-hospital',
    name: 'RVTH Royal Victoria Hospital',
    description: '',
    logo: '',
    industry: 'Healthcare',
    location: 'Banjul, Gambia',
    email: 'nursing@rvth.gov.gm',
    phone: '',
    website: 'https://rvth.gov.gm',
    social: {},
    size: '',
    founded: '',
    featured: false,
  },
  {
    id: 'nusrat-senior-secondary-school',
    name: 'Nusrat Senior Secondary School',
    description: '',
    logo: '',
    industry: 'Education',
    location: 'Banjul, Gambia',
    email: 'principal@nusratschool.gm',
    phone: '',
    website: 'https://nusratschool.gm',
    social: {},
    size: '',
    founded: '',
    featured: false,
  },
  {
    id: 'africell-gambia',
    name: 'Africell Gambia',
    description: '',
    logo: '',
    industry: 'IT & Tech',
    location: 'Banjul, Gambia',
    email: 'talent@africell.gm',
    phone: '',
    website: 'https://africell.gm',
    social: {},
    size: '',
    founded: '',
    featured: false,
  },
];

/* ============================================================
   Lookup helper — used by job-listings-data.js (and available
   anywhere) to resolve a companyId to its full company object.
   Not a rendering function; companies.js still owns
   getCompanyById()/getCompanies() for the Companies UI.
   ============================================================ */
function getCompanyListingById(id) {
  return companyListings.find(c => c.id === id) || null;
}
