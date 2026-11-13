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
     mission, vision, history — optional strings, shown in the
                   profile's "About" tab under the description.
     benefits    — optional array of strings, shown in a
                   dedicated "Benefits" tab (omitted entirely if
                   not set — no invented content).
     culture     — optional string, shown in a dedicated
                   "Culture" tab (omitted entirely if not set).

   Every field is optional except id/name — the Companies
   directory and profile page only render sections/fields that
   are actually present.
   ============================================================ */

const companyListings = [
     {
    id: 'insist-global',
    name: 'InSIST Global',
    description: 'InSIST Global is a technology company focused on solving local challenges with technology. It offers ICT solutions and services to clients and partners in The Gambia.',
    logo: 'https://www.insistglobal.com/assets/img/InSIST%20Logo2.png',
    industry: 'IT & Tech',
    location: 'The Gambia',
    email: 'insistcommunications@gmail.com',
    phone: '',
    website: 'https://www.insistglobal.com',
    social: {},
    size: '',
    founded: '',
    featured: false,
      },
      {
    id: 'giz',
    name: 'GIZ (Deutsche Gesellschaft für Internationale Zusammenarbeit)',
    description: 'The German Agency for International Cooperation (GIZ) supports sustainable development and international cooperation. It works with governments, organizations and other partners on projects related to economic development, governance, climate, education and employment.',
    logo: 'https://gamjobs.com/wp-content/uploads/2020/11/Germany-giz-1-200x170.png',
    industry: 'International Development',
    location: 'The Gambia',
    email: '',
    phone: '',
    website: 'https://www.giz.de/en',
    social: {},
    size: '',
    founded: '1975',
    featured: false,
    },
    {
    id: 'world-food-programme-wfp',
    name: 'World Food Programme (WFP)',
    description: 'The United Nations World Food Programme (WFP) is the world’s largest humanitarian organization addressing hunger and food insecurity. It provides food assistance during emergencies and works with communities to improve nutrition, resilience and long-term food security.',
    logo: 'https://gamjobs.com/wp-content/uploads/2026/04/word-200x300.webp',
    industry: 'Humanitarian Aid & International Development',
    location: 'The Gambia',
    email: '',
    phone: '',
    website: 'https://www.wfp.org/countries/gambia',
    social: {},
    size: '',
    founded: '1961',
    featured: false,
    },
    {
    id: 'nawec-gambia',
    name: 'NAWEC Gambia',
    description: 'The National Water and Electricity Company (NAWEC) is The Gambia’s primary public utility company, responsible for the generation, transmission and distribution of electricity, as well as the provision of water and sewerage services across the country.',
    logo: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQFfEVj3jRzqUHwc1rNb6FY1QFZ5vnW9RSz2ZvuIkorGg&s=10',
    industry: 'Utilities',
    location: 'Kanifing, Gambia',
    email: 'info@nawec.gm',
    phone: '+220 437 6090',
    website: 'https://nawec.gm',
    social: {},
    size: '1,001–5,000 employees',
    founded: '1996',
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
    id: 'qcell-gambia',
    name: 'QCell Gambia',
    description: '',
    logo: '',
    industry: 'IT & Tech',
    location: 'Banjul, Gambia',
    email: 'recruitment@qgroup.gm',
    phone: '',
    website: 'https://qcell.gm',
    social: {},
    size: '',
    founded: '',
    featured: false,
    benefits: [
      'Discounted staff mobile plans',
      'Transport allowance',
      'On-the-job technical training',
    ],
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
    mission: 'To connect every Gambian to opportunity through reliable, affordable mobile and data services.',
    vision: 'To be West Africa\'s most customer-loved telecommunications provider.',
    history: 'Africell launched operations in The Gambia as part of its West African expansion, building out mobile network coverage across the Greater Banjul Area and beyond.',
    benefits: [
      'Health insurance for staff and dependents',
      'Mobile data and airtime allowance',
      'Annual performance bonus',
      'Professional development and training budget',
    ],
    culture: 'A fast-paced, target-driven environment that rewards initiative. Teams work cross-functionally on network expansion, customer experience, and digital products, with regular town halls to keep everyone aligned on company direction.',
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
