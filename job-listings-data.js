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
  id: 'drivers-grcs',
  title: 'Drivers',
  companyId: 'gambia-red-cross-society',
  location: 'Kanifing, Gambia',
  category: 'Logistics',
  type: 'Full-Time',
  deadline: '28 Oct 2026',
  salary: '',
  experience: '5+ years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2022/09/GRCS-Logo-100x92.png',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Send a cover letter and CV to hr@redcross.gm with the subject line "Application for Driver Position", addressed to the Human Resources Manager, The Gambia Red Cross Society, 56 Mamadi Manjang Highway, Kanifing, P.O. Box 472, Banjul. Deadline: 28 October 2026. Female candidates are strongly encouraged to apply.',
  description: 'The Gambia Red Cross Society (GRCS) is hiring Drivers in its Logistics department, based at the GRCS Head Office and transferable to any of the 7 administrative regions, for the EU-funded project "Assistance and social support to migrants in The Gambia" (2025–2029). The role provides reliable, safe and efficient transport for staff, programme beneficiaries, stakeholders, materials and equipment; keeps the assigned vehicle in optimal condition through routine checks and up-to-date documents; follows traffic laws and fleet management procedures; plans routes and schedules; keeps records of mileage, fuel and maintenance; reports on vehicle performance and incidents; supports logistics for events, workshops and meetings; and is ready to respond to emergencies, including first aid and breakdowns.',
  requirements: '• High school diploma\n• 5 years of driving experience and a valid driver\'s licence\n• Good time management, written and verbal communication, and attention to detail\n• Able to maintain confidentiality and work independently and in a team\n• Experience with a humanitarian organisation and in emergencies is preferred\n• Fluent spoken and written English and good command of at least two local languages',
  perks: '',
  postedDate: '2026-10-15',
},
{
  id: 'grant-management-senior-officer-unops',
  title: 'Grant Management Senior Officer (ICS 9)',
  companyId: 'unops',
  location: 'Banjul, Gambia',
  category: 'Finance',
  type: 'Full-Time',
  deadline: '14 Nov 2026',
  salary: '',
  experience: '2–4 years (grant management)',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2026/07/unopsv1-01-100x100.jpg',
  applyLink: 'https://unjobs.org/vacancies/1787159198171',
  applyInfo: 'Apply at https://unjobs.org/vacancies/1787159198171. Local ICA, position level ICS 9, open-ended (subject to satisfactory performance and budget availability), based at WAMCO – The Gambia, Banjul, reporting to the Senior Project Manager.',
  description: 'The United Nations Office for Project Services (UNOPS) is hiring a Grant Management Senior Officer for the EU-funded EU-ISEY project, which aims to transform The Gambia\'s Senior Secondary Education sector, improve completion rates and reduce gender and socioeconomic inequalities. UNOPS is the lead implementing partner, working with UNFPA, Expertise France and local partners. Reporting to the Senior Project Manager, the officer supports monitoring of the project engagement between UNFPA, Expertise France, local NGOs and UNOPS and of delivery partners\' performance at country level. The role covers grant management (scoping the grants work package, preparing agreements, calls for proposals and grant awards, running proposal evaluation, administering implementing partners, reviewing their plans, budgets and reports, processing payments, assurance activities and grant closure), capacity assessment and building (including PSEA), financial management with the Finance Officer, project implementation support and knowledge management.',
  requirements: '• Bachelor\'s degree in business administration, finance, development studies, international relations, project management or a related field with 4 years of relevant experience, OR a Master\'s degree in a related field with 2 years of relevant experience\n• Progressively relevant experience in grant management, including grant management operations and reporting\n• Experience with and good knowledge of the humanitarian, development and peace nexus, working with the UN, donors and NGOs\n• Asset: project and/or financial management experience in public or private sector organisations; experience in West Africa; experience building and leading successful teams; experience with Google Suite\n• Full working knowledge of English; another official UNOPS language is an asset\n• Skills: financial analysis, grant administration, partner capacity assessment, compliance management, reporting, quality assurance, stakeholder management, risk management',
  perks: '',
  postedDate: '2026-10-14',
},
{
  id: 'monitoring-evaluation-learning-expert-enabel',
  title: 'Monitoring, Evaluation & Learning Expert',
  companyId: 'enabel',
  location: 'Banjul, Gambia',
  category: 'Monitoring & Evaluation',
  type: 'Full-Time',
  deadline: '20 Oct 2026',
  salary: 'Enabel scale (class 6) plus benefits package',
  experience: '5+ years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2025/02/Anabel-2-100x95.png',
  applyLink: 'https://jobs.enabel.be/job/Banjul-Monitoring-Evaluation-&-Learning-Expert/1444770233/',
  applyInfo: 'Apply online at https://jobs.enabel.be/job/Banjul-Monitoring-Evaluation-&-Learning-Expert/1444770233/. Final date for application: 20 October 2026.',
  description: 'Enabel, the Belgian development agency, is hiring a Monitoring, Evaluation & Learning (MEL) Expert for its Boosting Gambian Talents projects. Based in Banjul and reporting to the Project Manager, the expert provides strategic leadership for the design, governance, quality assurance and continuous improvement of monitoring, evaluation, learning and accountability systems, so that reliable evidence is generated and used for accountability, adaptive management, strategic decisions, policy dialogue and institutional learning. The role is particularly relevant for complex interventions involving multiple financing instruments, countries, implementing partners and beneficiary groups. Responsibilities include designing project-level MEL architectures, developing and revising Theories of Change, Results Frameworks and Performance Measurement Frameworks, writing MEL strategies, manuals and quality assurance mechanisms, overseeing data quality assessment, advising management, leading knowledge management and learning processes, integrating gender, youth and diaspora engagement, documenting entrepreneurial mobility outcomes, partnerships and job creation, facilitating learning sessions, and setting up feedback mechanisms for entrepreneurs, the diaspora and partners. 36-month contract, starting December 2026.',
  requirements: '• Master\'s degree in economics, statistics, agronomy, business administration, entrepreneurship, data science, social sciences, socio-economics or equivalent\n• 5 years in monitoring and evaluation of projects/development programmes\n• 3 years developing tools and methods for monitoring and evaluation, change and capitalisation of experiences\n• Mastery of project management tools: baseline, quarterly and annual monitoring, GIS\n• Asset: change management methodology and risk management in the public or private sector; advice, coaching and monitoring of the entrepreneurial ecosystem in The Gambia\n• English; French, Mandinka or Wolof may be an asset',
  perks: '36-month contract based in Banjul with regular travel (in the country and in Belgium); salary according to Enabel scales (class 6); 13th month, health insurance for the family, tuition bonus for dependent children; multicultural team.',
  postedDate: '2026-10-14',
},
{
  id: 'sales-representative-star-oil-gambia',
  title: 'Sales Representative',
  companyId: 'star-oil-gambia-ltd',
  location: 'Banjul, Gambia',
  category: 'Sales',
  type: 'Full-Time',
  deadline: '06 Nov 2026',
  salary: 'Competitive, plus performance-based incentives',
  experience: '3+ years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2026/10/Capture-decran-2026-10-06-09484-100x100.png',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Send your CV and cover letter to moussa.kalapo@staroilgroup.com by 6 November 2026, quoting "Sales Representative" in the subject line. Star Oil Gambia is an equal opportunity employer. Only shortlisted candidates will be contacted.',
  description: 'Star Oil Gambia Limited, part of the Star Oil Group, a petroleum and energy company operating across West and Central Africa, is hiring a Sales Representative to grow its fuel and lubricant sales by building strong customer relationships, winning new accounts and ensuring consistent service across an assigned territory. Duties include developing relationships with retail, commercial and industrial customers, achieving monthly and annual sales targets for fuels and lubricants, prospecting new clients, regularly visiting service stations and key accounts, monitoring market activity and competitor pricing, preparing weekly and monthly sales reports and forecasts, following up orders, deliveries and outstanding payments with Finance and Logistics, and complying with commercial policies, credit terms and HSE standards.',
  requirements: '• Bachelor\'s degree in Marketing, Business Administration or a related field\n• Minimum 3 years\' sales experience, preferably in the petroleum, energy or fast-moving consumer goods sector\n• Proven track record of meeting or exceeding sales targets; knowledge of the Gambian market and customer base is an advantage\n• Strong negotiation, communication and interpersonal skills\n• Proficiency in Microsoft Office and basic CRM or reporting tools\n• Able to work independently, manage priorities and meet deadlines; high integrity and customer focus\n• Valid driving licence and willingness to travel within the country\n• Fluent English; knowledge of local languages (Wolof, Mandinka, etc.) is an advantage',
  perks: 'Competitive salary and performance-based incentives; transport allowance, health insurance, etc.; training and career development opportunities within a multi-country group.',
  postedDate: '2026-10-14',
},
{
  id: 'finance-admin-manager-buzz-women',
  title: 'Finance & Admin Manager',
  companyId: 'buzz-women-gambia',
  location: 'Banjul, Gambia',
  category: 'Finance',
  type: 'Full-Time',
  deadline: '13 Nov 2026',
  salary: '',
  experience: '7–8 years (incl. 5 years in a management role)',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2026/01/images-1-100x100.png',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Send your application by email to communication.gambia@buzzwomen.org, clearly indicating the position applied for. Enquiries: +220 344 0244.',
  description: 'Buzz Women Gambia, which empowers women and girls through skills development, entrepreneurship and community leadership, is hiring a Finance & Admin Manager, reporting to the National Director and supervising the Finance Officer and the Procurement and Administrative Officer. The role leads the finance function: budgeting and financial planning, accounting and financial reporting, treasury and cash-flow management, internal controls and risk, donor financial management and grant compliance, external audit and statutory compliance (PAYE, social security, withholding tax), team leadership and capacity building, and strengthening financial systems, including readiness for the organisation\'s 2028–29 shared-services hub role. Banjul-based with field and programme-related travel as required; full-time, permanent (subject to funding availability).',
  requirements: '• Master\'s degree in Accounting, Finance, Business Administration or a related field\n• Membership of a recognised professional accounting body (e.g. ACCA, CPA, CIMA or ICAG)\n• Minimum 7–8 years\' progressively responsible experience in accounting and financial management, including at least 5 years in a management role\n• Demonstrated experience managing donor-funded budgets, grant reporting and donor compliance\n• Experience preparing financial statements, managing external audits and dealing with statutory authorities\n• Strong working knowledge of QuickBooks and advanced Excel; high integrity and ability to safeguard confidential financial information\n• Desirable: NGO or development experience in The Gambia or West Africa; familiarity with EU, UN, USAID and FCDO financial rules and with Gambian tax and labour legislation; experience implementing or upgrading accounting systems and financial policies\n• Technical competencies: financial planning and budgeting, financial accounting and reporting, grant and donor financial management, internal controls and risk management, treasury and cash management, audit and statutory compliance, financial systems; behavioural competencies: integrity and accountability, leadership and people development, analytical thinking, communication and influence, planning and organisation, collaboration, judgement and decision-making',
  perks: '',
  postedDate: '2026-10-13',
},
{
  id: 'people-and-culture-officer-buzz-women',
  title: 'People and Culture Officer',
  companyId: 'buzz-women-gambia',
  location: 'Banjul, Gambia',
  category: 'Human Resources',
  type: 'Full-Time',
  deadline: '13 Nov 2026',
  salary: '',
  experience: '2–3 years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2026/01/images-1-100x100.png',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Send your application by email to communication.gambia@buzzwomen.org, clearly indicating the position applied for. Enquiries: +220 344 0244.',
  description: 'Buzz Women Gambia is hiring a People and Culture Officer, reporting to the National Director and the Board Safeguarding Sub-Committee, to build the work culture and manage its human resources function. The role coordinates recruitment, onboarding and induction, maintains confidential personnel files, contracts, leave and attendance records, manages probation and contract-renewal processes, coordinates performance review documentation, leads staff training and development activities, gives HR policy guidance, keeps HR compliance trackers, and prepares routine reports on staffing, recruitment, leave and attendance. Banjul-based with occasional field and community travel; full-time, permanent (subject to funding availability).',
  requirements: '• Bachelor\'s degree in Human Resources Management, Business Administration, Management, Social Sciences or a related field\n• Minimum 2–3 years\' experience in human resources administration in a similar role\n• Demonstrated experience maintaining personnel records and supporting recruitment and employee administration\n• Good understanding of The Gambia\'s labour laws, HR policies, procedures and employee lifecycle processes\n• Desirable: professional HR certification; experience in The Gambia or wider West Africa; experience in an NGO, development or mission-driven organisation\n• Technical competencies: HR administration, recruitment and onboarding, HR systems and documentation, policy application, reporting and data management; behavioural competencies: communication, confidentiality and discretion, professionalism, collaboration, adaptability, integrity',
  perks: '',
  postedDate: '2026-10-13',
},
{
  id: 'finance-officer-buzz-women',
  title: 'Finance Officer',
  companyId: 'buzz-women-gambia',
  location: 'Banjul, Gambia',
  category: 'Finance',
  type: 'Full-Time',
  deadline: '13 Nov 2026',
  salary: '',
  experience: '2–4 years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2026/01/images-1-100x100.png',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Send your application by email to communication.gambia@buzzwomen.org, clearly indicating the position applied for. Enquiries: +220 344 0244.',
  description: 'Buzz Women Gambia is hiring a Finance Officer, reporting to the Finance Manager / Head of Finance, to maintain accurate financial records, support budgeting and financial reporting, process transactions, monitor expenditure and ensure compliance with financial policies and donor requirements. Duties include recording and documenting transactions, tracking expenditure against budgets and flagging variances, preparing routine financial reports and schedules, supporting month-end and year-end close, reviewing payment requests, maintaining cashbooks and bank reconciliations, supporting internal and external audits, and giving practical financial support to programme and operations teams. Banjul-based with field and programme travel as required; full-time, permanent (subject to funding availability).',
  requirements: '• Bachelor\'s degree in Accounting, Finance, Business Administration or a related field\n• Minimum 2–4 years\' relevant experience in accounting, finance or financial administration\n• Practical experience with bookkeeping, reconciliations, payment processing and financial reporting\n• Good working knowledge of accounting principles and financial controls\n• Strong attention to detail and accuracy; able to maintain confidential financial information\n• Desirable: professional accounting qualification or progress towards one; experience with NGOs, donor-funded programmes or development organisations\n• Technical competencies: accounting and bookkeeping, budget monitoring, financial reporting, reconciliation, financial controls; behavioural competencies: accuracy and attention to detail, integrity, communication, organisation, collaboration, problem solving',
  perks: '',
  postedDate: '2026-10-13',
},
{
  id: 'head-of-commercial-payments-orchestration-unit-reliance',
  title: 'Head of Commercial Payments Orchestration Unit',
  companyId: 'reliance-financial-services',
  location: 'Kairaba Avenue, Gambia',
  category: 'Business Development',
  type: 'Full-Time',
  deadline: '27 Oct 2026',
  salary: '',
  experience: '',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2022/11/RFS-LOGO-100x100.png',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Submit your application and CV in hard copy only, addressed to the HR Manager, Reliance Financial Services, 46a Kairaba Avenue. Deadline: Tuesday 27 October 2026.',
  description: 'Reliance Financial Services is hiring a Head of Commercial Payments Orchestration Unit, reporting to the Managing Director and CEO and joining the CPO Steering Committee on appointment. The unit is a commercial layer above BANTABA 2.0, the national instant payment system, earning revenue from money transfer operator and remittance landing fees, enterprise collections, merchant acquiring, settlement float and platform licensing. It does not yet exist, so this is a builder\'s role before an operator\'s: the postholder takes it from technology implementation through first live transaction and commercial launch, owns its commercial performance, originates and holds the relationships on which each revenue line depends (money transfer operators, enterprise clients, merchants, banks, mobile money operators), manages the technology vendor, works with Gamswitch and supports the Central Bank relationship, builds the team and operating model, and reports to the Steering Committee. It is not a technology delivery or project management role. Permanent, full-time; remuneration within a Board-approved band.',
  requirements: '• Substantial payments experience in a bank, payment service provider, switch, mobile money operator or fintech, with direct exposure to transaction processing and settlement\n• Experience building a new product, unit, market entry or platform from design to live operation\n• Demonstrated business development with money transfer operators and with enterprise clients and their treasuries, with revenue grown across more than one product line\n• Working understanding of payment system architecture, integration and settlement, enough to hold a technology vendor to account\n• Experience in a regulated environment and dealing with a central bank or comparable regulator\n• Able to lead a small team through ambiguity and work across finance, technology, risk and operations\n• Desirable: instant payment systems, ISO 20022 or Mojaloop; MTO/remittance corridors or merchant acquiring at scale; Gambian or West African payments knowledge; partner negotiation and commercial structuring',
  perks: '',
  postedDate: '2026-10-13',
},
{
  id: 'real-estate-sales-agent-estate4mission',
  title: 'Real Estate Sales Agent',
  companyId: 'estate4mission',
  location: 'Serrekunda, Gambia',
  category: 'Real Estate',
  type: 'Full-Time',
  deadline: '15 Nov 2026',
  salary: 'Fixed monthly salary + performance-based commission',
  experience: '5+ years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2026/10/Scherm%C2%ADafbeelding-2026-10-13-om-09.50.27-100x100.png',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Apply with your CV and a brief description of your relevant real estate sales experience by email to joost@quadraat.global. Enquiries: +31 6 19069595 (WhatsApp).',
  description: 'Estate4Mission is hiring an experienced, motivated Real Estate Sales Agent in The Gambia to promote and sell its properties, identify potential buyers, manage client relationships, property viewings and negotiations, follow up consistently with prospects and ongoing deals, and close sales. The role works closely with the company\'s team in the Netherlands and requires regular, accurate and structured sales reports and meeting agreed sales targets and deadlines.',
  requirements: '• Minimum 5 years\' proven experience in real estate sales\n• Strong knowledge of the Gambian real estate market\n• Excellent communication and negotiation skills; good written and spoken English\n• Professional attitude, reliability and punctuality\n• Able to work independently while coordinating closely with the team\n• Strong reporting skills, transparency and accountability',
  perks: 'Full-time employment; competitive fixed monthly salary plus sales-based commission; direct collaboration with an international team based in the Netherlands; opportunity to grow within an expanding real estate company.',
  postedDate: '2026-10-13',
},
{
  id: 'procurement-officer-sos',
  title: 'Procurement Officer',
  companyId: 'sos-childrens-village-gambia',
  location: 'Bakoteh, Gambia',
  category: 'Procurement',
  type: 'Full-Time',
  deadline: '12 Nov 2026',
  salary: '',
  experience: '3–5 years',
  plan: 'free',
  logo: '',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Submit a letter of interest with CV and certificates to job.apply@sosgambia.org with the subject line PROCUREMENTOFFICER2025. Only successful candidates will be contacted.',
  description: 'SOS Children\'s Villages in The Gambia is hiring a Procurement Officer to manage the end-to-end procurement process for the National Association, reporting to the Finance & Controlling Manager and working closely with the finance and programmes teams. The role covers sourcing suppliers and negotiating contracts, launching and managing tenders in line with SOS procurement procedures, analysing quotations and preparing comparative bid analyses for the National Procurement Committee, maintaining a pre-qualified supplier list and reviewing supplier performance, checking deliveries against purchase orders, monitoring stock and inventory levels, keeping accurate procurement and inventory records, and submitting a monthly procurement report covering activities, savings, supplier performance and compliance.',
  requirements: '• Bachelor\'s degree in Supply Chain Management, Business Administration, Logistics or a related field; a professional procurement certification (e.g. CIPS) is highly desirable\n• Minimum 3–5 years\' proven experience in a procurement or supply chain role, preferably in an NGO or international organisation\n• In-depth knowledge of procurement principles, tendering processes and contract management\n• Strong negotiation, communication, analytical and organisational skills with high attention to detail\n• Proficiency in Microsoft Office (Word, Excel, Outlook)\n• Integrity and confidentiality; able to work under pressure and meet tight deadlines\n• Experience in fleet or asset management is desirable; knowledge of the local Gambian market and suppliers is an added advantage',
  perks: 'Competitive salary and benefits package, supportive team environment, and the chance to work for a well-respected NGO.',
  postedDate: '2026-10-12',
},
{
  id: 'me-data-quality-assistant-sfl',
  title: 'M&E and Data Quality Assistant',
  companyId: 'shelter-for-life-international',
  location: 'Sukuta, Gambia',
  category: 'Monitoring & Evaluation',
  type: 'Full-Time',
  deadline: '27 Oct 2026',
  salary: '',
  experience: '2+ years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2020/10/shelter-100x100.png',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Apply through the Shelter For Life online application portal (use the "Apply Here" link on the original advert), submitting your CV and a short cover letter. Applications sent by email will not be considered. Deadline: 27 October 2026; late applications will not be considered. Only shortlisted candidates will be contacted. Female candidates are encouraged to apply.',
  description: 'Shelter For Life International (SFL) is hiring an M&E and Data Quality Assistant for the USDA-funded CROP-H (Cultivating Resilient and Optimal Production – Horticulture) project, reporting to the CROP-H M&E Manager. The role supports the project\'s monitoring, evaluation, learning and data management systems: implementing the M&E Plan and Performance Monitoring Plan, developing and testing data collection tools, supporting baseline, midline, endline and routine surveys, cleaning, validating and maintaining project data, running data quality checks, spot checks, back-checks and Data Quality Assessments, maintaining and updating the indicator tracking system, preparing periodic reports, dashboards, charts and other visualisations, joining field monitoring visits, supporting training of staff, enumerators, Regional Coaches and partners, and keeping organised M&E records for evaluations and audits.',
  requirements: '• Bachelor\'s degree in Monitoring and Evaluation, Statistics, Economics, Social Sciences, Development Studies, Agricultural Economics, Data Management or a related field; additional training in M&E, data management, statistics or research methods is an advantage\n• At least 2 years\' experience in M&E, data management, data quality assurance or research, preferably in humanitarian, development, agriculture or donor-funded programmes\n• Experience in data collection, cleaning, verification, analysis and reporting, and with digital data collection platforms and databases (e.g. KoboToolbox, ODK, SurveyCTO, ActivityInfo)\n• Strong Microsoft Excel skills (data cleaning, validation, formulas, pivot tables, visualisation); SPSS, Stata, R or Power BI is an advantage\n• Understanding of data confidentiality and secure data management; strong analytical and attention-to-detail skills\n• Excellent written and verbal English; knowledge of local languages is an asset\n• Willing to travel regularly to field sites, including rural and hard-to-reach areas',
  perks: '',
  postedDate: '2026-10-12',
},
{
  id: 'consumer-protection-officer-gccpc',
  title: 'Consumer Protection Officer',
  companyId: 'gambia-competition-consumer-protection-commission',
  location: 'Kotu, Gambia',
  category: 'Customer Service',
  type: 'Full-Time',
  deadline: '20 Oct 2026',
  salary: 'Grade IIIB',
  experience: '2+ years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2023/08/GCCPC-logo-large-100x100.jpg',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Address your application to The Executive Secretary, Gambia Competition and Consumer Protection Commission, 36 Kotu East. Email: info@gcc.gm. Telephone: 4466789 / 4466954. Deadline: 20 October 2026.',
  description: 'The Gambia Competition and Consumer Protection Commission (GCCPC) is hiring a Consumer Protection Officer to receive, handle and resolve consumer complaints, run consumer education and awareness programmes, conduct market investigations and research, and provide advisories to consumers, businesses, government agencies and consumer associations.',
  requirements: '• Bachelor\'s degree in Business Administration, Economics, Law or a related field\n• At least 2 years\' relevant post-qualification experience\n• Computer literate with proficiency in basic office applications',
  perks: '',
  postedDate: '2026-10-10',
},
{
  id: 'director-of-consumer-protection-gccpc',
  title: 'Director of Consumer Protection',
  companyId: 'gambia-competition-consumer-protection-commission',
  location: 'Kotu, Gambia',
  category: 'Customer Service',
  type: 'Full-Time',
  deadline: '20 Oct 2026',
  salary: 'Grade 1B',
  experience: '7+ years (in a managerial role)',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2023/08/GCCPC-logo-large-100x100.jpg',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Address your application to The Executive Secretary, Gambia Competition and Consumer Protection Commission, 36 Kotu East. Email: info@gcc.gm. Telephone: 4466789 / 4466954. Deadline: 20 October 2026.',
  description: 'The Gambia Competition and Consumer Protection Commission (GCCPC) is hiring a Director of Consumer Protection to provide strategic leadership to the Commission on consumer protection matters, including consumer education and advocacy, handling and resolving consumer complaints, investigations, research and policy advisories.',
  requirements: '• Master\'s degree in Business Administration, Economics, Law or a related field\n• Experience in consumer protection enforcement/administration or a related field\n• At least 7 years\' relevant post-qualification experience in a managerial role\n• Computer literate with proficiency in basic office applications',
  perks: '',
  postedDate: '2026-10-10',
},
{
  id: 'operational-information-management-performance-reporting-officer-wfp',
  title: 'Operational Information Management & Performance Reporting Officer (NOC)',
  companyId: 'world-food-programme-wfp',
  location: 'Fajara, Gambia',
  category: 'Operations',
  type: 'Full-Time',
  deadline: '21 Oct 2026',
  salary: '',
  experience: '5+ years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2026/04/word-200x300.webp',
  applyLink: 'https://wd3.myworkdaysite.com/recruiting/wfp/job_openings/job/Banjul-Gambia-The_Republic-Of-Th/Operational-Information-Management---Performance-Reporting-Officer--NOC_JR127432',
  applyInfo: 'Apply online only through WFP E-Recruitment (Workday): complete your online profile and upload your CV and cover letter. Applications sent by email, LinkedIn or any other channel are not considered. Requisition #JR127432. Deadline: 21 October 2026. Only Gambian nationals are eligible; qualified women are encouraged to apply. Only shortlisted candidates will be contacted.',
  description: 'The World Food Programme (WFP) is hiring an Operational Information Management & Performance Reporting Officer (NOC), based in Banjul and reporting to the Country Director. The role leads and coordinates operational information management, performance reporting and resource management activities that give WFP a consistent operating picture and support timely decision-making — including technical advice and oversight, collating and approving operational and political/humanitarian analysis, supporting the Annual Country Report, coordinating with other UN agencies, building staff and partner capacity (including disaster-management simulations), managing a small OIM team, and supporting the Country Office in emergencies through Operational Task Forces.',
  requirements: '• Advanced university degree in Political Science, Economics, Statistics, Information Management, Journalism, Business Management, Social Sciences or a related field (or a first degree with additional years of related experience and/or training)\n• Typically 5+ years\' postgraduate professional experience in a relevant field, with a background and interest in international humanitarian development\n• Sound understanding of OIM concepts and best practices; strong analytical skills\n• Strong oral and written communication skills; able to lead, motivate and develop small teams of junior staff\n• Fluency (level C) in English\n• Gambian nationals only',
  perks: '',
  postedDate: '2026-10-09',
},
{
  id: 'programme-policy-officer-head-of-programme-wfp',
  title: 'Programme Policy Officer (Head of Programme) (NOC)',
  companyId: 'world-food-programme-wfp',
  location: 'Fajara, Gambia',
  category: 'NGO',
  type: 'Full-Time',
  deadline: '21 Oct 2026',
  salary: '',
  experience: '',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2026/04/word-200x300.webp',
  applyLink: 'https://www1.wfp.org/careers/job-openings',
  applyInfo: 'Apply online only through the WFP E-Recruitment (Workday) system with your CV and cover letter; CVs sent by email, LinkedIn or other channels are not considered. Deadline: 21 October 2026. Only Gambian nationals are eligible; qualified women are encouraged to apply. Only shortlisted candidates will be contacted.',
  description: 'WFP is hiring a Programme Policy Officer (Head of Programme) at NOC level — a one-year fixed-term post based in Banjul, reporting to the Deputy Country Director — to design and manage programmes of moderate size or complexity that meet food assistance needs, and to provide technical advice and oversight on programme strategy and implementation. Duties include translating programme policy into country-level practice, advising on assessment, objectives, transfer modalities and innovative approaches, supporting government and partner food-security and nutrition programmes, building operational partnerships, managing operational research and analytical reporting, contributing to resource mobilisation and emergency preparedness, and leading a team within a moderate budget.',
  requirements: '• Advanced university degree in International Affairs, Economics, Nutrition/Health, Agriculture, Environmental Science, Social Sciences or another field relevant to international development assistance (or a first degree with additional years of related experience and/or training)\n• Experience across the programme portfolio, including VAM/Nutrition\n• Has led a sub-office, a small country/area office programme team, or a component of a country office programme portfolio\n• Has engaged in policy discussions and provided input into policy decisions\n• Fluency (level C) in English\n• Gambian nationals only',
  perks: '',
  postedDate: '2026-10-09',
},
{
  id: 'programme-policy-officer-direct-transfers-wfp',
  title: 'Programme Policy Officer (Direct Transfers) (NOB)',
  companyId: 'world-food-programme-wfp',
  location: 'Fajara, Gambia',
  category: 'NGO',
  type: 'Full-Time',
  deadline: '21 Oct 2026',
  salary: '',
  experience: '',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2026/04/word-200x300.webp',
  applyLink: 'https://www1.wfp.org/careers/job-openings',
  applyInfo: 'Apply online only through the WFP E-Recruitment (Workday) system with your CV and cover letter; CVs sent by email, LinkedIn or other channels are not considered. Deadline: 21 October 2026. Only Gambian nationals are eligible; qualified women are encouraged to apply. Only shortlisted candidates will be contacted.',
  description: 'WFP is hiring a Programme Policy Officer (Direct Transfers) at NOB level — a 12-month fixed-term post based in Banjul, reporting to the Deputy Country Director — to support policy and programme activities that meet food assistance needs. The role contributes to projects, plans and processes aligned with programme policy, provides project management support to programmes of considerable size and complexity, develops data-gathering and monitoring systems, researches policy and operational issues, prepares timely programme reporting, liaises with internal and external counterparts, supports partnerships and capacity building, and guides more junior staff.',
  requirements: '• Advanced university degree in International Affairs, Economics, Nutrition/Health, Agriculture, Environmental Science, Social Sciences or another field relevant to international development assistance (or a first degree with additional years of related experience and/or training)\n• Has deepened technical knowledge through exposure to technical teams\n• Has taken leadership of implementing programmes and provided input into policy discussions and decisions\n• Fluency (level C) in English\n• Gambian nationals only',
  perks: '',
  postedDate: '2026-10-09',
},
{
  id: 'rfq-security-services-gtboard',
  title: 'RFQ: Provision of Security Services',
  companyId: 'gambia-tourism-board',
  location: 'Kotu, Gambia',
  category: 'Security',
  type: 'Contract',
  deadline: '26 Oct 2026',
  salary: '',
  experience: '',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2020/10/GTBoard-100x100.jpg',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Collect the RFQ documents from the Procurement Unit, Gambia Tourism Board, Kotu, Bertil Harding Highway (Mon–Thu 9:30am–3:30pm; Fri 9:30am–12 noon). Submit your quotation in a sealed envelope marked "RFQ – PROVISION OF SECURITY SERVICES FOR GTBOARD OFFICE PREMISES" to the same address by 26 October 2026 at 12:30pm. Enquiries: 877 6958 77 or 872 2214 80.',
  description: 'The Gambia Tourism Board (GT Board) invites eligible, qualified and experienced security service providers to submit sealed quotations for security services at its office premises. The assignment requires six security personnel: two for the morning shift, three for the night shift and one floating/relief guard. Quotations are evaluated on compliance with all requirements and the lowest evaluated responsive quotation, with no weighted technical scoring; award is subject to procurement rules and availability of funds.',
  requirements: '• Completed and signed quotation/RFQ submission form\n• Detailed financial quotation showing the cost of providing the six security personnel\n• Company profile, including relevant experience providing security services\n• Valid business registration certificate\n• Valid security company licence/permit or other authorisation from a competent authority\n• Evidence of relevant experience, preferably contracts or references from previous clients\n• Acceptance of the terms and conditions in the RFQ document',
  perks: '',
  postedDate: '2026-10-09',
},
{
  id: 'sales-personnel-mfh-group',
  title: 'Sales Personnel',
  companyId: 'mfh-group',
  location: 'Yundum, Gambia',
  category: 'Sales',
  type: 'Full-Time',
  deadline: '22 Oct 2026',
  salary: '',
  experience: '',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2020/05/MFH-Group-100x100.png',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Send your CV and cover letter to apply@gamjobs.com. Applications are received on a rolling basis; only shortlisted candidates will be contacted.',
  description: 'MFH Group is hiring Sales Personnel to promote and sell LG products from its showroom — attending to customer enquiries, explaining product features, benefits and prices, recommending suitable products, following up on enquiries to support sales targets, keeping the showroom clean and attractive, assisting with basic sales records and stock checks, and handling customer complaints professionally.',
  requirements: '• Minimum Senior Secondary School Certificate or equivalent\n• Good command of spoken and written English\n• Good communication and interpersonal skills\n• Basic computer literacy\n• Previous experience in sales, retail or customer service is an added advantage',
  perks: '',
  postedDate: '2026-10-09',
},
{
  id: 'facilities-manager-nawec',
  title: 'Facilities Manager',
  companyId: 'nawec-gambia',
  location: 'Kanifing, Gambia',
  category: 'Facility Management',
  type: 'Full-Time',
  deadline: '30 Oct 2026',
  salary: '',
  experience: '5+ years (incl. 2 years supervisory/managerial)',
  plan: 'free',
  logo: '',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Email a curriculum vitae and cover letter to recruitment@nawec.gm, referencing the position applied for. Closing date: 30 October 2026, close of business.',
  description: 'NAWEC is hiring a Facilities Manager in the Group Corporate Services Directorate, reporting to the Senior Facilities, Transport and Security Manager, to manage the maintenance, optimisation and efficient operation of NAWEC\'s buildings, grounds, substations, water treatment plants and other infrastructure nationwide. The role covers maintenance schedules, technical reports and budgets, coordinating civil works and capital projects, supervising contractors and vendors, regular inspections, emergency response, health, safety and environmental compliance, grounds and waste management, preventive maintenance of air-conditioning, electrical and plumbing systems, and office space planning. Office- and field-based, with regular site visits.',
  requirements: '• Bachelor\'s degree in Civil Engineering, Building Technology, Facilities Management or a related technical discipline\n• Minimum 5 years\' experience in facilities management, building maintenance, technical operations or infrastructure management, including at least 2 years in a supervisory or managerial role\n• Strong knowledge of building systems (plumbing, electrical, general facility maintenance) is an added advantage\n• Competencies: vendor and contract management, health, safety and environmental awareness, planning and organising, problem solving and decision making, multitasking',
  perks: '',
  postedDate: '2026-10-07',
},
{
  id: 'estate-documentation-officer-nawec',
  title: 'Estate & Documentation Officer',
  companyId: 'nawec-gambia',
  location: 'Kanifing, Gambia',
  category: 'Facility Management',
  type: 'Full-Time',
  deadline: '30 Oct 2026',
  salary: '',
  experience: '3+ years',
  plan: 'free',
  logo: '',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Email a curriculum vitae and cover letter to recruitment@nawec.gm, referencing the position applied for. Closing date: 30 October 2026, close of business.',
  description: 'NAWEC is hiring an Estate and Documentation Officer in the Group Corporate Services Directorate, reporting to the Facilities Manager, to manage its property records and estate documentation. The role maintains accurate physical and electronic records of properties, land, buildings, leases and agreements; tracks the preparation, renewal and expiry of leases, licences and permits; keeps the property register; assists with land acquisition, registration and transfers; conducts site visits to verify boundaries and occupancy; liaises with government authorities, landlords and surveyors; supports resolution of ownership and boundary issues; and monitors unauthorised use of NAWEC properties. Office- and field-based.',
  requirements: '• At least a Bachelor\'s degree in Management, Business Administration, Estate Management or a related field\n• Minimum 3 years\' experience in estate/property management, land administration or a related field\n• Experience in property valuation and managing land title deeds; experience working with the Department of Lands and Survey and Physical Planning preferred\n• Good knowledge of property records, leases, land documentation and estate administration; records-management certification or experience is an added advantage\n• Proficient in MS Office and electronic document management systems; strong attention to detail, communication and stakeholder-management skills\n• Able to conduct field inspections, handle confidential information and meet deadlines',
  perks: '',
  postedDate: '2026-10-07',
},
{
  id: 'door-to-door-sales-agents-starline',
  title: 'Door-to-Door Sales Agents (12 positions)',
  companyId: 'starline-pharmaceuticals',
  location: 'Brufut, Gambia',
  category: 'Sales',
  type: 'Full-Time',
  deadline: '27 Oct 2026',
  salary: 'D5,000 (Month 1), D10,000 (Month 2), D15,000 (Month 3) during probation',
  experience: '',
  plan: 'free',
  logo: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRmA8uChW9v99PTfLer976gZQ8JCSpF42-rgcBxNFmmcw&s=10',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Submit an application letter and a copy of your ID card by email to starlineremedy@gmail.com, or in person at Starline, Brufut Highway, Brufut. Deadline: 27 October 2026. Only shortlisted candidates will be contacted; interviews on 29 October 2026.',
  description: 'Starline, on Brufut Highway, is building a team of 12 door-to-door sales agents to bring its services and quality cosmetics to every home in Brufut and surrounding communities, starting 1 November 2026. Agents visit homes in an assigned zone, introduce Starline and its services, sell its cosmetics and personal care products at approved prices, give each new customer a voucher for 5% off their first visit, register households and record each visit and sale in the daily register, and account accurately for stock and cash at the end of each day.',
  requirements: '• Minimum education: Grade 9\n• Aged 18–40; lives in Brufut or surrounding communities\n• Speaks Mandinka or Wolof and English\n• Polite, friendly, honest and respectful; trustworthy with money and stock\n• Marketing skills are an advantage',
  perks: 'Monthly pay during the 3-month probation (Nov 2026 – Jan 2027): D5,000 in Month 1, D10,000 in Month 2, D15,000 in Month 3; opportunity for full-time employment after successful probation; 5 working days per week; full training, uniform and ID card.',
  postedDate: '2026-10-06',
},
{
  id: 'project-coordinator-probitas-grcs',
  title: 'Project Coordinator (PROBITAS)',
  companyId: 'gambia-red-cross-society',
  location: 'Kanifing, Gambia',
  category: 'Project Management',
  type: 'Full-Time',
  deadline: '18 Oct 2026',
  salary: 'GMD 30,000 net per month',
  experience: '3+ years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2022/09/GRCS-Logo-100x100.png',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Send a cover letter and CV to hr@redcross.gm with the subject line "Application for Project Coordinator (PROBITAS)", addressed to the Human Resources Manager, The Gambia Red Cross Society, 56 Mamadi Manjang Highway, Kanifing, P.O. Box 472, Banjul. Deadline: 18 October 2026. Female candidates are strongly encouraged to apply.',
  description: 'The Gambia Red Cross Society (GRCS) is hiring a Project Coordinator in its Health & WASH unit (reporting to the Health & WASH Manager) for the PROBITAS-funded project "Strengthening health laboratory systems and improving community health in The Gambia" (2025–2027), run with the Spanish Red Cross in public health facilities and communities of the Central River and West Coast Regions. Based at GRCS headquarters in Kanifing with regular field visits, the role leads project planning, coordination and implementation, works with the PMER team on the M&E framework, prepares narrative and financial reports, ensures donor-fund efficiency and compliance, supports audits, runs communication and visibility activities, maintains project files, supports partnerships with the Spanish Red Cross, Ministry of Health and communities, and manages project closure and asset handover. Contract runs to June 2027.',
  requirements: '• Bachelor\'s degree or equivalent in Public Health, Project Management, International Development, Public Administration or a related field\n• 3 years\' progressive experience in programme planning and reporting at national or local level\n• Experience setting up, managing and coordinating projects, including leading teams\n• Experience planning and facilitating trainings, workshops and meetings, especially in the health sector; community engagement and social mobilisation experience\n• Experience in the Red Cross Movement; understanding of the Logical Framework Matrix\n• Excellent interpersonal and written communication, analytical and advanced computer skills\n• Fluent English and good command of at least one widely spoken local language',
  perks: '',
  postedDate: '2026-10-05',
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
