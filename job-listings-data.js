/* ============================================================
   JOB LISTINGS — MASTER JOB DATA
   job-listings-data.js

   ★ EDIT THIS FILE TO MANAGE JOBS ON THE JOB SEARCH BOARD ★

   This file owns two things:

   1. `jobListings` — the array you actually edit. Every job
      shown on the Job Search Board lives here as JOB-SPECIFIC
      data only (title, salary, description, requirements,
      etc.). It does NOT contain company name, logo, industry,
      website, or contact email — those live once in
      companyListings (companies-data.js) and are pulled in via
      `companyId`.

   2. `JOB_LISTINGS` — an auto-built, read-only array that
      merges each jobListings entry with its company's info
      from companyListings. This is what the rest of the app
      (script.js, smart-search.js, companies.js,
      unlock-share-feature.js) actually reads, unchanged, so no
      other file had to be rewritten. You never edit
      `JOB_LISTINGS` directly — it's regenerated from
      `jobListings` + `companyListings` every page load.

   This file must load AFTER companies-data.js (see the
   <script> order in index.html) so `companyListings` already
   exists when the merge below runs.

   ── HOW TO ADD A JOB ──────────────────────────────────────
   Copy any object in `jobListings` below, paste it as a new
   entry, and fill in the fields. Set `companyId` to an existing
   company's `id` from companies-data.js (add the company there
   first if it doesn't exist yet). Nothing else needs to change.

   ── HOW TO UPDATE A JOB ───────────────────────────────────
   Find the object by its `id` in `jobListings` and edit any
   field directly.

   ── HOW TO DELETE A JOB ───────────────────────────────────
   Remove its object from `jobListings`. This does not affect
   the company it was linked to.

   ── HOW A JOB REFERENCES ITS COMPANY ──────────────────────
   Via `companyId`, which must match a `companyListings` entry's
   `id` in companies-data.js. Nothing about the company is
   duplicated here.

   ── FIELD NOTES ───────────────────────────────────────────
     id         — unique, kebab-case, used in deep links
                  (?job=id) and share links; once published,
                  treat as permanent — changing it breaks old
                  shared links.
     companyId  — must match an id in companyListings.
     category   — the JOB's category (used by Job Search
                  filters). This can differ from the company's
                  industry (companyListings) — e.g. a Marketing
                  role at a Hospitality company.
     deadline   — 'DD Mon YYYY' string, or omit for open-ended.
     expired    — OPTIONAL, `true` marks the job as past its
                  application deadline; the UI should then show
                  the grey "Job Expired" tag. Omit (or false) for
                  open jobs. Re-check whenever you update this
                  file: once a job's `deadline` date has passed,
                  set `expired: true`.
     plan       — 'free' | 'premium' | 'featured'. Controls the
                  "★ Featured"/plan badge on the job card.
     logo       — leave '' to use the company's logo
                  (companyListings). Only set this to override
                  the logo for this ONE job posting specifically
                  (rare — e.g. a co-branded/sponsored listing).
     applyLink  — where the "Apply Now" button sends the user.
     postedDate — OPTIONAL, 'YYYY-MM-DD'. Feeds Google's JobPosting
                  "datePosted" structured-data field (seo-manager.js).
                  If omitted, a stable placeholder date is used
                  instead so the field is never left blank — add the
                  real date here when known for full accuracy.
     documents  — OPTIONAL array. Adds a "Job Documents" download
                  section to this job's listing (job-documents.js).
                  Omit entirely (or leave empty) for a job with no
                  documents — the section then stays hidden.
                    documents: [
                      { file: 'job-description.pdf',  label: 'Job Description' },
                      { file: 'application-form.pdf', label: 'Application Form' },
                    ]
                  `label` is optional (falls back to a title-cased
                  filename); an optional `type` (e.g. 'DOCX')
                  overrides the auto-detected file-extension badge.
                  Files must be placed at:
                    assets/documents/jobs/{this job's id}/{file}
   ============================================================ */

const jobListings = [
{
  id: 'human-resources-manager-crs',
  title: 'Human Resources Manager',
  companyId: 'catholic-relief-services',
  location: 'Kairaba Avenue, Gambia',
  category: 'Human Resources',
  type: 'Full-Time',
  deadline: '10 Oct 2026',
  salary: 'Salary Grade 9',
  experience: '5+ years (incl. 3 years managing an HR function)',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2020/07/crs-catholic-relief-services-100x100.jpg',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Email your application to GM_HR@crs.org. Applications will be reviewed on a rolling basis. Qualified women are strongly encouraged to apply.',
  description: 'Catholic Relief Services (CRS), the official international humanitarian agency of the Catholic community in the United States, is hiring a Human Resources Manager for its Country Program, reporting to the Senior Operations Manager (Operations department). The role partners with the Country Program Senior Management Team to provide strategic HR direction across recruitment, staff development, performance management, employee relations, compensation and benefits, onboarding, policies, staff care and employee administration. It ensures HR processes meet agency, donor and local legal requirements, gives HR advice and coaching to managers, staff and partners, leads training needs assessment and development programmes, drives staff retention and engagement, acts as the Country Program focal point on HR matters (and possibly Code of Conduct and Safeguarding), oversees personnel records and HR analytics, and supports partners\' capacity as local actors. Travel of up to 25% is required.',
  requirements: '• Bachelor\'s degree in Human Resources Management or Business Administration (required); a Master\'s in HR Management, Business Administration or Organizational Development is preferred\n• Minimum 5 years\' HR experience, preferably with an international or local NGO, including at least 3 years managing an HR function and strong knowledge of HR best practices and standards\n• Thorough knowledge of local labour law and ability to analyse and interpret employment laws, regulations and policies\n• Strong experience presenting, facilitating and coaching on HR topics; proficient in MS Office, web conferencing tools and HRIS\n• Strong relationship management, strategic, analytical, planning and negotiation skills; able to maintain confidentiality\n• Fluent English; willing and able to travel up to 25%',
  perks: '',
  postedDate: '2026-10-01',
},
{
  id: 'resource-mobilization-business-development-manager-grcs',
  title: 'Resource Mobilization & Business Development Manager',
  companyId: 'gambia-red-cross-society',
  location: 'Kanifing, Gambia',
  category: 'Business Development',
  type: 'Full-Time',
  deadline: '13 Oct 2026',
  salary: '',
  experience: '5–7 years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2022/09/GRCS-Logo-100x100.png',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Send a cover letter and CV to hr@redcross.gm with the subject line "Application for Resource Mobilization & Business Development Manager". Address applications to the Human Resources Manager, The Gambia Red Cross Society, 56 Mamadi Manjang Highway, Kanifing, P.O. Box 472, Banjul. Deadline: 13 October 2026. Female candidates are strongly encouraged to apply.',
  description: 'The Gambia Red Cross Society (GRCS), with the Spanish Red Cross, is hiring a Resource Mobilization & Business Development Manager under the EU-funded project "Assistance and social support to migrants in The Gambia" (2025–2029), reporting to the Secretary General. The role leads GRCS resource mobilisation, fundraising and business development to diversify funding and make humanitarian services sustainable beyond project funding. It covers developing the fundraising strategy, managing donor, embassy, foundation and corporate relationships, leading proposal development and donor reports, running local fundraising campaigns, donor research and due diligence, supporting GRCS business units (Gplus, rental services, clinic, first aid and paramedic school, branch businesses, diaspora donations), negotiating MoUs and CSR partnerships, maintaining the donor and pipeline database, and building staff and volunteer capacity in fundraising and compliance.',
  requirements: '• Bachelor\'s degree in Business Administration, Development Studies, Economics, Marketing, International Relations or a related field; a Master\'s is an added advantage\n• Minimum 5–7 years\' experience in resource mobilisation, fundraising, business development or partnerships, preferably in a humanitarian or development organisation\n• Proven experience in proposal writing and donor negotiations, with demonstrated success securing institutional and private funding\n• Experience with the Red Cross / Red Crescent Movement or similar NGOs is an advantage\n• Strong strategic thinking, analytical, negotiation and stakeholder engagement skills; proficient in Microsoft Office\n• Fluent English and good command of at least two local languages',
  perks: '',
  postedDate: '2026-09-30',
},
{
  id: 'cooperatives-development-grants-officer-sfl',
  title: 'Cooperatives Development and Grants Officer',
  companyId: 'shelter-for-life-international',
  location: 'Brusubi, Gambia',
  category: 'Agriculture',
  type: 'Full-Time',
  deadline: '12 October 2026',
  salary: '',
  experience: '3+ years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2020/10/shelter-100x100.png',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Apply through the Shelter For Life online application portal (use the "Apply Here" link on the original advert), submitting your CV and a short cover letter. Applications sent by email will not be considered. Deadline: 12 October 2026; late applications will not be considered. Only shortlisted candidates will be contacted.',
  description: 'Shelter For Life International (SFL) is hiring a Cooperatives Development and Grants Officer for the USDA-funded CROP-H (Climate Resilient Optimization for Productivity in Horticulture) project, based in a field sub-office and reporting to the Horticulture Marketing Manager. The role builds the operational and business capacity of horticulture associations, cooperatives and federations; develops buyer–seller and market linkages with processors, exporters, input suppliers and the tourism sector; delivers training of trainers (farming as a business, business plans, cooperative governance); runs the small grants process for producer groups and MSMEs (screening committee, transparent criteria, post-investment support); builds partnerships with banks, credit unions and MFIs for access to finance; and supports field reporting and M&E data collection.',
  requirements: '• Degree in Business Administration and/or a related field\n• At least 3 years\' experience in capacity building of horticulture associations, cooperatives or federations, developing market linkages, market systems development and business advising\n• Experience in project planning, implementation, monitoring and evaluation\n• Strong communication, adult teaching and community-level facilitation skills; social and behaviour change experience is an asset\n• Previous work with banks, INGOs and the private sector, or with horticulture agribusinesses and farmer cooperatives, is a strong asset\n• Proficient in MS Office; good English writing; knowledge of multiple local languages is a strong asset',
  perks: '',
  postedDate: '2026-09-30',
},
{
  id: 'operations-manager-pasma-company',
  title: 'Operations Manager',
  companyId: 'pasma-company-ltd',
  location: 'Jambanjelly, Gambia',
  category: 'Operations',
  type: 'Full-Time',
  deadline: '30 Oct 2026',
  salary: 'Competitive',
  experience: '3+ years',
  plan: 'free',
  logo: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTVyo4A69FTvoA5Pyg4WQjmqiNMpRXegmtj0XHjePh7S1uJbMASRd_u2I8&s=10',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Email a detailed CV, copies of academic and professional certificates, a cover letter, and contact details of at least three professional referees to saikou@pasmacompanyltd.com and Maimuna.platt@pasmacompanyltd.com. Deadline: 30 October 2026. Only shortlisted candidates will be contacted.',
  description: 'PASMA Company Limited, a supplier and distributor of staple food commodities (rice, sugar, onions, tea, potatoes, cooking oil) operating a 10,000m² warehouse and distributing across The Gambia, Senegal and Guinea-Bissau, is hiring an Operations Manager reporting to the CEO/General Manager. The role oversees operations planning and coordination, warehouse and inventory management, logistics and distribution, fleet and asset management (maintenance schedules, fuel and utilisation monitoring), procurement and supply-chain support, health, safety and compliance, and operational reporting and M&E. Full-time, with an initial 3-month probation.',
  requirements: '• Bachelor\'s degree in Operations Management, Logistics and Supply Chain Management, Procurement, Business Administration, Transport or Industrial Management, or a related field\n• At least 3 years\' progressively responsible experience in operations, logistics, warehousing, procurement, supply chain or distribution\n• Demonstrated experience in warehouse operations, inventory management, transport coordination and operational planning; experience in temperature-controlled warehousing\n• Added advantages: CIPS Level 4, CILT Level 4 or equivalent; electrical engineering background; commodity trading, FMCG, import/export experience; multi-location operations; managing a team of 25+\n• Strong leadership, communication and organisational skills; proficient in Microsoft Office and sales/inventory management systems',
  perks: '25 working days\' annual leave; performance bonus of 5–10% of annual salary depending on experience; company car after 6–9 months; public liability and health insurance.',
  postedDate: '2026-09-30',
},
{
  id: 'support-quality-training-lead-wave',
  title: 'Support Quality & Training Lead',
  companyId: 'wave',
  location: 'Kotu, Gambia',
  category: 'Customer Service',
  type: 'Full-Time',
  salary: '',
  experience: '5+ years (incl. 4 years in a leadership/coaching role)',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2024/05/wve-100x100.png',
  applyLink: 'https://www.wave.com/en/careers/job/6207477004?gh_jid=6207477004',
  applyInfo: 'Submit your resume via https://www.wave.com/en/careers/job/6207477004?gh_jid=6207477004.',
  description: 'Wave, the mobile-money company building financial services for Africa, is hiring a permanent Support Quality & Training Lead in Kotu to manage a team of Support Quality & Training Officers within the Customer Service department. The role ensures every customer contact reflects Wave\'s values and delivers a great customer experience: maintaining knowledge-management systems, documenting processes and standards, creating and delivering training, producing analytical reports linking quality performance to customer satisfaction, executing the Quality Framework, collaborating across departments, and leading and developing the team.',
  requirements: '• Fluency in English and local languages\n• Bachelor\'s degree\n• 5+ years\' experience in customer service or call-centre operations, with at least 4 years in a leadership or coaching position\n• Strong knowledge of customer service\n• Significant experience training large teams, including scheduling sessions via Zoom or Google Meet\n• Strong priority-setting, attention to detail, interpersonal and diplomatic communication skills; available every day of the week, including weekends if necessary',
  perks: 'Competitive salary; 100% of health insurance premium covered for you and your dependents; parental leave (26 weeks for mothers, 4 weeks for fathers) and subsidised child care; gym and fitness class subsidies; airtime reimbursement; free food and a beautiful office space.',
  postedDate: '2026-09-30',
},
{
  id: 'radio-access-network-manager-dk-telecom',
  title: 'Radio Access Network (RAN) Manager',
  companyId: 'dk-telecom-ltd',
  location: 'The Gambia',
  category: 'IT & Tech',
  type: 'Full-Time',
  deadline: '15 Oct 2026',
  salary: '',
  experience: '2+ years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2025/03/dk-100x100.png',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Submit your CV, cover letter and relevant qualifications to jobs@dktelecom.gm. Deadline: 15 October 2026.',
  description: 'DK Telecom is hiring a Radio Access Network (RAN) Manager to lead RAN planning, design, capacity, coverage and licensed/unlicensed spectrum management; network performance, RF optimisation, availability and service quality; RAN operations, preventive maintenance, fault resolution, upgrades and network expansion; and team leadership, vendor management, technical standards and departmental performance.',
  requirements: '• BSc/BEng in Radio Engineering, Telecommunications Engineering or a closely related field\n• Minimum 2 years\' experience in RAN operations in a senior technical or leadership capacity\n• Proficiency in RF planning, link-budget analysis, spectrum analysis and network management platforms such as Cambium cnMaestro or equivalent\n• Able to interpret network KPIs, diagnose RF/interference and capacity issues and implement corrective actions\n• Strong leadership and communication skills, managing geographically dispersed technical teams and vendors',
  perks: '',
  postedDate: '2026-09-28',
},
{
  id: 'head-of-treasury-reputable-company',
  title: 'Head of Treasury',
  companyId: 'a-reputable-company',
  location: 'Kairaba Avenue, Gambia',
  category: 'Finance',
  type: 'Full-Time',
  deadline: '28 Oct 2026',
  salary: '',
  experience: '7+ years (incl. 2 years senior leadership)',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2020/11/images-3-100x100.jpg',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Send your application to mandccgambia@gmail.com. Only shortlisted candidates will be contacted.',
  description: 'A multinational commercial bank in The Gambia is seeking a Head of Treasury to lead asset and liability management (ALCO), liquidity planning and control, and cash-flow projections; prepare internal and regulatory treasury reports; scan and assess markets; manage forex-related records and negotiable instruments; manage balance-sheet elements to remove inefficiency and revenue leakage; work with Finance on balance-sheet growth in line with anticipated liquidity and capital needs; liaise with regulators; and coordinate investments in fixed income products and interbank placements.',
  requirements: '• Bachelor\'s degree in Finance, Economics, Accounting or a related field (mandatory); a Master\'s or MBA in Finance is an added advantage\n• Minimum 7 years\' experience in treasury, risk management or corporate finance within banking or financial services\n• At least 2 years in a senior leadership role managing treasury in a commercial bank\n• Proven track record in liquidity management, funding strategies and risk mitigation\n• Strong understanding of regulatory frameworks and financial instruments\n• Strategic thinking and leadership, financial modelling and analytical skills, and excellent communication and stakeholder management',
  perks: '',
  postedDate: '2026-09-24',
},
{
  id: 'chief-information-security-officer-reputable-company',
  title: 'Chief Information Security Officer (CISO)',
  companyId: 'a-reputable-company',
  location: 'Kairaba Avenue, Gambia',
  category: 'IT & Tech',
  type: 'Full-Time',
  deadline: '28 Oct 2026',
  salary: '',
  experience: '5+ years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2020/11/images-3-100x100.jpg',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Send your application to mandccgambia@gmail.com. Only shortlisted candidates will be contacted.',
  description: 'A multinational commercial bank in The Gambia is seeking a Chief Information Security Officer to lead and oversee the bank\'s information security strategy, ensure all systems and data are protected, and strengthen the institution\'s cybersecurity position.',
  requirements: '• Master\'s or postgraduate degree in Computer Science, Engineering, Mathematics or a relevant field, OR professional qualifications such as CCNP Security, CISSP, CEH or equivalent\n• Minimum of 5 years\' relevant work experience\n• Proven expertise in information security, cybersecurity and information security management\n• Strong leadership and decision-making skills, with the ability to communicate complex security concepts\n• Excellent problem-solving abilities and a proactive approach to an evolving security landscape',
  perks: '',
  postedDate: '2026-09-24',
},
{
  id: 'business-performance-management-lead-reputable-company',
  title: 'Business Performance Management Lead',
  companyId: 'a-reputable-company',
  location: 'Kairaba Avenue, Gambia',
  category: 'Finance',
  type: 'Full-Time',
  deadline: '28 Oct 2026',
  salary: '',
  experience: '5+ years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2020/11/images-3-100x100.jpg',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Send your application to mandccgambia@gmail.com.',
  description: 'A multinational commercial bank in The Gambia is seeking a results-oriented Business Performance Management Lead to coordinate the bank\'s annual budgeting, forecasting and business planning; monitor financial and non-financial performance against budgets, targets and strategic objectives; prepare monthly, quarterly and annual reports for Management, Board Committees and the Board; run variance analysis and surface the key drivers of performance; and maintain performance dashboards, KPIs and management information reports.',
  requirements: '• Bachelor\'s degree in Finance, Accounting, Economics, Business Administration, Statistics or a related field (mandatory); ACCA, CIMA, CFA or an MBA is an added advantage\n• Minimum 5 years\' experience in business performance management, FP&A, management reporting or related functions within banking or financial services\n• Experience in budgeting, variance analysis and performance reporting, and in preparing management and Board-level reports\n• Strong understanding of banking products, financial statements and performance drivers\n• Budgeting, forecasting and financial-modelling expertise; proficiency in Excel, Power BI and other performance-management tools\n• Data analytics and business intelligence experience is an added advantage',
  perks: '',
  postedDate: '2026-09-24',
},
{
  id: 'direct-sales-agent-aps-wallet',
  title: 'Direct Sales Agent (Merchant Onboarding)',
  companyId: 'aps-wallet',
  location: 'Old Yundum, Gambia',
  category: 'Sales',
  type: 'Full-Time',
  deadline: '16 Oct 2026',
  salary: '',
  experience: '',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2024/08/APS-1-100x100.png',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Email an up-to-date CV and educational credentials to hr@apswallet.gm, or submit a physical application to: Human Resources Department, APS International Limited T/A APS Wallet, Coastal Road, Old Yundum.',
  description: 'APS Wallet is hiring a Direct Sales Agent for merchant onboarding — acquiring and registering new merchants, activating and training them on APS Wallet payment solutions, building relationships through regular field visits, reactivating inactive merchants, and meeting daily, weekly and monthly targets.',
  requirements: '• Minimum Senior Secondary School Certificate, diploma or degree in a relevant field\n• Experience in sales, marketing, customer service, banking, fintech or mobile money is an advantage\n• Basic computer, smartphone and digital application skills\n• Excellent communication, sales, negotiation and interpersonal skills\n• Self-motivated, target-oriented and able to work extensively in the field',
  perks: '',
  postedDate: '2026-09-16',
},
{
  id: 'admin-finance-manager-transgambia',
  title: 'Admin & Finance Manager',
  companyId: 'transgambia-bridge-company',
  location: 'The Gambia',
  category: 'Finance',
  type: 'Full-Time',
  deadline: '',
  salary: '',
  experience: '3+ years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2024/12/logo-transGambia-bridge-100x100.png',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Send a comprehensive CV to apply@gamjobs.com with the subject line "Finance Officer Application – [Your Name]". Rolling basis — no fixed deadline.',
  description: 'Transgambia Bridge Company (TBC Ltd) is hiring an Admin & Finance Manager, reporting to the Head of Finance Africa50, to run day-to-day finance and administration — petty cash administration and reconciliation, bookkeeping and ledger posting, payables and bank reconciliations, financial and budget reporting, internal controls, procurement oversight and corporate administration.',
  requirements: '• Bachelor\'s degree in Accounting, Finance, Business Administration (Accounting option) or a related field\n• 3+ years in finance or accounting, including petty cash management and reconciliation\n• Experience with accounting software and preparing financial reports and reconciliations\n• Knowledge of financial reporting standards, internal controls, budgeting and tax compliance; strong Excel skills\n• ACCA, CIMA, CPA or equivalent is an added advantage',
  perks: '',
  postedDate: '2026-08-31',
},
{
  id: 'intern-data-scientist-acrometrics',
  title: 'Intern Data Scientist / Statistician',
  companyId: 'acrometrics-consultancy',
  location: 'Kairaba Avenue, Gambia',
  category: 'IT & Tech',
  type: 'Internship',
  salary: '',
  experience: 'Final-year student / recent graduate',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2026/08/Acrometric-100x40.png',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Send application documents to apply@gamjobs.com. Rolling basis — no fixed deadline.',
  description: 'A 3–6 month internship supporting statistical analysis, machine learning and applied AI work for a health-research and data consultancy — cleaning datasets, building reproducible R/Python workflows, assisting with ML model development, and getting exposure to NLP and unstructured-data projects under supervision.',
  requirements: '• Final-year student or recent graduate in Statistics, Data Science, Maths, Biostatistics, Computer Science or similar\n• Working knowledge of R or Python from coursework or personal projects\n• Basic grounding in descriptive statistics, probability, and regression\n• Some hands-on data cleaning/visualisation experience\n• Familiarity with SQL, Git, or ML libraries (scikit-learn, PyTorch, TensorFlow) a plus',
  perks: 'Mentorship from experienced data professionals, real project exposure, end-of-internship portfolio, and consideration for future roles for strong performers.',
  postedDate: '2026-08-20',
},
{
  id: 'intern-clinical-data-manager-acrometrics',
  title: 'Intern Clinical Data Manager',
  companyId: 'acrometrics-consultancy',
  location: 'Kairaba Avenue, Gambia',
  category: 'Data Management',
  type: 'Full-Time',
  deadline: '',
  salary: '',
  experience: '',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2026/08/Acrometric-100x40.png',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Send application documents to apply@gamjobs.com. Rolling basis — no fixed deadline.',
  description: 'A 3–6 month internship supporting AcroMetrics\' clinical and health research databases — setting up and maintaining Electronic Data Capture (EDC) systems, building case report forms, running data validation checks, managing data queries, and supporting UAT and study documentation under supervision.',
  requirements: '• BSc in Computer Science, Information Systems, Statistics, Data Science, Health Informatics, or related field (or final-year student)\n• Good working knowledge of Excel and common data formats (CSV)\n• Basic understanding of databases and data structures\n• Strong analytical mindset and attention to detail\n• Basic SQL, Python/R, or Power BI exposure a plus',
  perks: 'Stipend provided for the duration of the internship; potential pathway to employment for strong performers, subject to organisational needs.',
  postedDate: '2026-08-12',
},
];

/* ============================================================
   AUTO-BUILT — do not edit below this line.

   JOB_LISTINGS is the flat, company-enriched array every other
   file in the app (script.js, smart-search.js, companies.js,
   unlock-share-feature.js) reads. It is rebuilt from
   `jobListings` + `companyListings` on every load, so company
   info is never duplicated or allowed to drift out of sync —
   edit the company once in companies-data.js and every job
   using it updates automatically.
   ============================================================ */
const JOB_LISTINGS = jobListings.map(job => {
  const company = (typeof getCompanyListingById === 'function')
    ? getCompanyListingById(job.companyId)
    : null;

  return Object.assign({}, job, {
    company:   company ? company.name     : (job.company || ''),
    industry:  company ? company.industry : (job.industry || ''),
    website:   company ? company.website  : (job.website || ''),
    email:     company ? company.email    : (job.email || ''),
    // A job can still set its own `logo` to override the
    // company's logo for that one listing; empty string falls
    // through to the company logo, then to the auto-resolved
    // assets/logos/{slug}.* / initials fallback in script.js.
    logo:      job.logo || (company ? company.logo : '') || '',
  });
});
