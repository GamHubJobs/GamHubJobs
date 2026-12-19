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
  id: 'engineering-asset-investment-manager-sesco',
  title: 'Engineering Asset & Investment Manager',
  companyId: 'sesco-gambia',
  company: 'Sustainable Energy Services Company (SESco) Ltd',
  location: 'Bakau, Gambia',
  category: 'Engineering',
  type: 'Full-Time',
  deadline: '11 Dec 2026',
  salary: '',
  experience: '5+ years in power sector management and 3+ years supporting asset management',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2026/04/logo-sesco-100x100.jpg',
  applyLink: 'mailto:mchoi@sesco.gm?subject=Application%20for%20Engineering%20Asset%20%26%20Investment%20Manager',
  applyInfo: 'Submit an expression of interest (cover letter and CV as one PDF file) by email to Mustapha Choi, General Manager, SESco (mchoi@sesco.gm), with a copy to Mr. Lamin Conteh, SESco Technical Manager (lconteh@sesco.gm). Attn: The General Manager, Sustainable Energy Services Company, Cape Point, Bakau. Hard copies will not be accepted. Deadline: Friday, 11 December 2026 at 17:00 GMT. Female candidates are encouraged to apply.',
  description: 'The Sustainable Energy Services Company (SESco) Ltd, created to provide sustainable, cost-effective and clean energy supply and services to public-sector schools and health facilities, and implementing the installation of up to 1,100 solar PV systems with battery storage financed by the European Investment Bank, is hiring a permanent Engineering Asset & Investment Manager within the Senior Management Team, reporting to the General Manager. The role manages investments in solar PV power assets, seeks performance improvements and pursues special value-added projects: identifying, planning and implementing projects that enhance asset life and value, and providing cross-functional support for commercial and engineering operating solutions. The manager ensures best practice in safety, quality and environmental performance, enhances each project\'s returns and value, ensures compliance with contractual agreements, acts as the primary point of contact for all asset management activities, and works with the Technical & O&M Manager, Commercial Manager and Financial Manager. Also prepares and supports Management Information System (MIS) reporting for the Senior Management Team and Board of Directors, and supports setting up M&E systems and the asset register.',
  requirements: '• Degree in engineering or a related discipline preferred; postgraduate management/leadership experience in Engineering Project Management is a distinct advantage\n• Five years\' experience in power sector management and three years supporting overall asset management\n• Experience supporting asset management registers and building data systems for MIS reports\n• Experience with financial tools and principles such as cost/benefit analysis, accounting standards, budgeting and financial modelling\n• Practical project management experience in an engineering environment; leading or participating in high-level power project negotiations is an advantage\n• Solid understanding of power delivery concepts and operations; familiarity with commercial structures in the power sector, and with project finance and capital structures\n• Experience building or working with spreadsheet-based models for engineering and operations\n• Strong critical thinking, report writing (Excel, Word, PowerPoint), communication, organisational skills and attention to detail',
  perks: '',
  postedDate: '2026-11-20',
},
{
  id: 'driver-a-reputable-company-bakau',
  title: 'Driver',
  companyId: 'a-reputable-company',
  company: 'A reputable company (Bakau)',
  location: 'Bakau, Gambia',
  category: 'Logistics & Transport',
  type: 'Full-Time',
  deadline: '20 Dec 2026',
  salary: '',
  experience: '5+ years of driving experience',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2020/11/images-3-100x100.jpg',
  applyLink: 'mailto:hggambialtd@hotmail.co.uk?subject=Application%20for%20Driver',
  applyInfo: 'Email copies of your CV and relevant certificates or licence to hggambialtd@hotmail.co.uk, or post them to P.O. Box 4660, Bakau, The Gambia. Tel: 833833161 / 872252268. Deadline: 20 December 2026.',
  description: 'A reputable company based in Bakau is seeking an enthusiastic, qualified and experienced Driver. The successful applicant must be able to drive within and outside The Gambia, including Senegal, and work with minimal supervision.',
  requirements: '• Qualified and experienced driver with work experience in driving\n• Holder of a valid Gambian driver\'s licence\n• Minimum of five (5) years of driving experience\n• Ability to drive within and outside The Gambia (including Senegal)\n• Good communication skills in English\n• At least 25 years of age\n• Honest and reliable, able to work with minimal supervision',
  perks: '',
  postedDate: '2026-11-20',
},
{
  id: 'finance-admin-manager-nccrm',
  title: 'Finance & Administration Manager',
  companyId: 'nccrm-gambia',
  company: 'National Early Warning and Response Mechanism Coordinating Centre (NCCRM)',
  location: 'Kololi, Gambia',
  category: 'Finance',
  type: 'Full-Time',
  deadline: '18 Dec 2026',
  salary: 'Grade D of the Agency\'s pay scale',
  experience: '10+ years (or 8+ years with an advanced degree)',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2024/07/logo-NCCR-100x100.png',
  applyLink: 'mailto:info@nccrm.gov.gm?subject=Application%20for%20Finance%20%26%20Administration%20Manager',
  applyInfo: 'Email your application and all relevant documents to info@nccrm.gov.gm, or drop them off at the NCCRM office at Kololi New Road, Senegambia (C7RM+CV8). Enquiries: 87 735 6607. Deadline: 18 December 2026.',
  description: 'The National Early Warning and Response Mechanism Coordinating Centre (NCCRM) is hiring a Finance & Administration Manager, reporting to the Director General, to ensure the effective functioning of the Centre in matters of finance and administration and to provide overall supervision of its operations in line with sound financial management and accounting principles. Key responsibilities: organising and leading administrative functions in line with organisational policies and procedures; ensuring compliance with the financial procedures of the Centre\'s financing agreements; translating executive goals into internal administrative procedures and workflow guidelines; preparing monthly, quarterly and annual financial statements, balance sheets and profit/loss reports; managing accounts payable/receivable, general ledgers, bank reconciliations and staff payroll; developing annual budgets, tracking expenditure and managing cash flow projections; managing purchasing agreements, vendor relationships, equipment tracking and asset registers; ensuring all transactions comply with internal policies and the laws and regulations of The Gambia; and designing and enforcing financial and administrative safeguards to prevent waste or miscalculation.',
  requirements: '• Minimum of a Bachelor\'s degree in Accounting or Business Administration\n• Minimum of ten (10) years\' relevant professional experience, or eight (8) years with an advanced degree\n• Good knowledge of Microsoft Office tools (Word, Excel, PowerPoint, Email)\n• Strong interpersonal and leadership skills and a demonstrated capacity to prioritise activities and deliver timely results\n• Excellent oral and written communication skills',
  perks: '',
  postedDate: '2026-11-18',
},
{
  id: 'sales-officer-medisys',
  title: 'Sales Officer',
  companyId: 'medisys-gambia-ltd',
  company: 'Medisys Gambia Ltd',
  location: 'Brusubi, Gambia',
  category: 'Sales & Marketing',
  type: 'Full-Time',
  deadline: '15 Dec 2026',
  salary: '',
  experience: 'Healthcare-sector background is an added advantage',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2026/11/DOC-20260603-WA0219-1-pdf.jpg',
  applyLink: 'mailto:medisysgambialtd@gmail.com?cc=sales@medisysgambia.com&subject=Application%20for%20Sales%20Officer',
  applyInfo: 'Send your application and CV to medisysgambialtd@gmail.com and sales@medisysgambia.com. Deadline: 15 December 2026.',
  description: 'Medisys Gambia Ltd, a team dedicated to advancing healthcare through quality medical devices, laboratory solutions and exceptional service, is hiring a full-time Sales Officer in Brusubi. Key responsibilities: assisting in identifying potential clients; assisting in preparing proposals, quotations and reports; managing client databases and maintaining accurate sales records; and supporting marketing campaigns and product launches.',
  requirements: '• Diploma or degree in Biology or a related field\n• Diploma or degree in Sales/Marketing or a related field\n• Basic computer skills (Microsoft Office and CRM software)\n• Good written and verbal communication and organisational skills\n• Background in the healthcare sector is an added advantage',
  perks: '',
  postedDate: '2026-11-18',
},
{
  id: 'food-control-director-fsqa',
  title: 'Food Control Director',
  companyId: 'fsqa-gambia',
  company: 'Food Safety and Quality Authority of The Gambia (FSQA)',
  location: 'The Gambia',
  category: 'Operations',
  type: 'Full-Time',
  deadline: '17 Dec 2026',
  salary: 'Grade IB of the Authority\'s pay scale',
  experience: '5+ years post-qualification (including 5 years in a managerial or supervisory role)',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2021/03/FSQA-100x100.png',
  applyLink: 'mailto:ngaye@fsqa.gm?subject=Application%20for%20Food%20Control%20Director',
  applyInfo: 'Send all relevant documents to ngaye@fsqa.gm. Deadline: 17 December 2026.',
  description: 'The Food Safety and Quality Authority of The Gambia (FSQA) is hiring a Food Control Director, reporting to the Director General, to ensure the effective functioning of the Food Control Department in planning, programming, monitoring and overall supervision of its operations and the implementation of official controls in relation to food. Specific tasks: preparing annual work programmes, budgets, and quarterly and annual reports; preparing annual inspection and facilities audit plans and reports; preparing and managing inspection guidelines, SOPs and reports; preparing risk profiles for different types of food business; guiding and mentoring food business operators on compliance with official controls; providing technical leadership, including for inspections outside working hours; providing food safety personnel at official borders for inspection and certification of food imports and exports; managing delegation of authority to other bodies (MOUs) and auditing delegated control functions; ensuring effective animal feed controls nationwide; managing and staffing regional offices; maintaining the list of licensed establishments and issuing import and export certificates; preparing and implementing crisis management plans; updating the food safety information system; issuing legal compliance notices and collaborating with the Regulatory Affairs Director and the Ministry of Justice on prosecutions; designing a strategy for the integrity of official controls; maintaining a pool of trained Food Inspectors for a risk-based inspection system; providing technical leadership in risk management; appraising Department personnel; and carrying out other tasks assigned by the Director General.',
  requirements: '• Minimum MSc in Food Sciences (including Food Technology, Food Safety, Food Hygiene), Veterinary Medicine, Plant Health, Fisheries and Aquaculture or a related field\n• Five (5) years\' post-qualification working experience, including 5 years in a managerial or supervisory role\n• Experience in Food Safety & Quality Management is an added advantage\n• Advanced knowledge of a wide range of software (word processing, spreadsheets, presentations, email, internet)\n• Strong interpersonal and leadership skills, with demonstrated capacity to prioritise activities and deliver results in a timely manner',
  perks: '',
  postedDate: '2026-11-17',
},
{
  id: 'scientific-committee-member-fsqa',
  title: 'Scientific Committee Member',
  companyId: 'fsqa-gambia',
  company: 'Food Safety and Quality Authority of The Gambia (FSQA)',
  location: 'The Gambia',
  category: 'Other',
  type: 'Full-Time',
  salary: '',
  experience: 'Relevant scientific qualifications and experience',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2021/03/FSQA-100x100.png',
  applyLink: 'mailto:ngaye@fsqa.gm?subject=Scientific%20Committee',
  applyInfo: 'Send all relevant documents to ngaye@fsqa.gm.',
  description: 'The Food Safety and Quality Authority of The Gambia (FSQA) has published the Terms of Reference of its Scientific Committee. The Committee is responsible for developing and proposing the Authority\'s scientific opinions, including the assessment of food safety risks, and for requesting information and research to support those assessments. It is composed of six independent scientific experts with relevant qualifications and experience, appointed by the Board of Directors on the advice of the Director General for a renewable period of three years, following a call for expressions of interest. Members choose a Chairperson and a Vice Chairperson from among themselves. The Committee issues scientific opinions at the request of the Board of Directors or on its own initiative, adopts opinions by majority (recording minority opinions), may request ad hoc working groups where a subject falls outside its members\' competence, works to identify and resolve potential divergence with the opinions of other scientific bodies, and requires members to disclose any interest in a company or undertaking the Committee proposes to contract with and not take part in related deliberations or votes. The Authority\'s Scientific Affairs Directorate serves as the Committee\'s Secretariat.',
  requirements: '• Independent scientific expert with relevant qualifications and experience in food and feed safety and related fields\n• Able to serve a renewable three-year term\n• Willingness to disclose any conflicts of interest and abstain from related deliberations',
  perks: '',
  postedDate: '2026-11-17',
},
{
  id: 'nurse-early-screening-ncd-defeat-ncd',
  title: 'Nurse – Early Screening Programme for NCDs',
  companyId: 'defeat-ncd-partnership',
  company: 'The Defeat-NCD Partnership',
  location: 'Kairaba Avenue, Gambia',
  category: 'Healthcare',
  type: 'Full-Time',
  deadline: '15 Dec 2026',
  salary: 'Commensurate with qualifications and experience',
  experience: '2+ years (clinical, preferably community health, NCD management or mobile outreach)',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2025/09/Defeat-NCD_Logo.png',
  applyLink: 'mailto:secretariat@defeat-ncd.org?subject=Nurse%20-%20Kairaba%20Avenue',
  applyInfo: 'Email a cover letter, detailed CV, copies of academic and professional certificates and the names and contact details of two professional referees to secretariat@defeat-ncd.org. Subject line: the job title applied for – the location applied for. Deadline: 15 December 2026. Applications are reviewed on a rolling basis. Gambian citizens with authorisation to work in The Gambia only; Ministry of Health employees are not eligible.',
  description: 'The Defeat-NCD Partnership, an international not-for-profit working to reduce premature mortality from non-communicable diseases (SDG 3.4), is launching a Mobile Medical Unit (MMU) Early Screening Programme and is hiring a Nurse, reporting to the Medical Officer and Programme Lead of the Gambia NCD Programme. The programme focuses on early detection, digital data collection, risk analysis and referrals for conditions such as diabetes, hypertension, cardiovascular diseases, and breast, cervical and oral cancer. Key duties: clinical responsibilities (assisting patient assessments and screenings, measuring vitals, glucose and blood pressure, collecting and preparing samples, basic first aid, risk factor analysis and referrals, infection prevention and control); community engagement (educating patients and families on NCD prevention, distributing materials, working with community leaders, NGOs and health workers, facilitating health education sessions); programme coordination (supporting outreach planning, mobilising communities, managing medical supplies and equipment in the unit); data management and reporting (accurate patient records, data digitalisation, monthly and quarterly reports); and professional conduct and training (nursing ethics, confidentiality, mentoring junior staff and community health workers). Fixed-term, initially one year and renewable subject to performance and funding; regular travel to communities in the mobile medical bus and referral facilities, including remote areas.',
  requirements: '• Diploma or degree in Nursing from a recognised institution\n• Valid nursing registration/licence in The Gambia\n• Minimum 2 years\' clinical experience, preferably in community health, NCD management or mobile outreach programmes\n• Strong communication and interpersonal skills, with the ability to engage diverse communities\n• Previous involvement in community health outreach; familiarity with digital health tools for data collection; experience in NCD and cancer screening\n• Ability to work in remote and resource-limited settings; strong teamwork and coordination\n• Excellent verbal and written English and proficiency in at least one programme-community language such as Mandinka, Wolof, Fula or Jola\n• Gambian citizen with authorisation to work in The Gambia',
  perks: '',
  postedDate: '2026-11-11',
},
{
  id: 'junior-medical-officer-early-screening-ncd-defeat-ncd',
  title: 'Junior Medical Officer – Early Screening Programme for NCDs',
  companyId: 'defeat-ncd-partnership',
  company: 'The Defeat-NCD Partnership',
  location: 'Kairaba Avenue, Gambia',
  category: 'Healthcare',
  type: 'Full-Time',
  deadline: '15 Dec 2026',
  salary: 'Commensurate with qualifications and experience',
  experience: '1–2 years (clinical, preferably NCD management, primary healthcare or community health)',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2025/09/Defeat-NCD_Logo.png',
  applyLink: 'mailto:secretariat@defeat-ncd.org?subject=Junior%20Medical%20Officer%20-%20Kairaba%20Avenue',
  applyInfo: 'Email a cover letter, detailed CV, copies of academic and professional certificates and the names and contact details of two professional referees to secretariat@defeat-ncd.org. Subject line: the job title applied for – the location applied for. Deadline: 15 December 2026. Applications are reviewed on a rolling basis; only shortlisted candidates will be contacted. Gambian citizens with authorisation to work in The Gambia only.',
  description: 'The Defeat-NCD Partnership is launching a Mobile Medical Unit (MMU) Early Screening Programme and is hiring a Junior Medical Officer, working under the Medical Officer and Programme Lead of the Gambia NCD Programme, to deliver screening services for hypertension, diabetes, obesity, cardiovascular diseases, breast cancer, sickle cell anaemia and other NCDs in remote and underserved communities. Key duties: clinical responsibilities (early screening, diagnostic evaluations and risk assessment, physical examinations, interpreting diagnostic tests, lifestyle counselling, overseeing sample collection, and referrals to secondary or specialised care); programme coordination and supervision (overseeing daily MMU operations, supervising and mentoring the MMU nurse and driver, planning community screening camps with community leaders, NGOs and health authorities, and ensuring stock of supplies and screening kits); data management, digitalisation and reporting (digitising patient data in real time using mHealth tools, risk analysis, monthly and quarterly reports, and confidential data handling); and community engagement and awareness (public awareness campaigns, strengthening referral networks, training community health workers, and supporting research and innovations such as telemedicine). Fixed-term, initially one year and renewable subject to performance and funding; constant travel for fieldwork in remote areas.',
  requirements: '• Medical degree (MBBS, MD) or equivalent from a recognised institution\n• Full registration with the Medical Council in The Gambia\n• 1–2 years\' clinical experience, preferably in NCD management, primary healthcare or community health settings\n• Experience in community screening programmes and public health\n• Proficiency in digital health tools for data collection and reporting\n• Strong interpersonal and leadership skills, with the ability to work in remote and resource-limited settings\n• Excellent verbal and written English and proficiency in at least one programme-community language such as Mandinka, Wolof, Fula or Jola\n• Experience in mobile health outreach; knowledge of national and international NCD guidelines; ability to coordinate logistics and field operations\n• Gambian citizen with authorisation to work in The Gambia',
  perks: '',
  postedDate: '2026-11-11',
},
{
  id: 'business-development-intern-insist-global',
  title: 'Business Development Intern',
  companyId: 'insist-global',
  location: 'The Gambia',
  category: 'Business Development',
  type: 'Internship',
  salary: 'Paid internship',
  experience: 'No experience required (entry-level)',
  plan: 'free',
  logo: '',
  applyLink: 'mailto:insistcommunications@gmail.com?subject=Application%20for%20Business%20Development%20Intern',
  applyInfo: 'Send your CV and a cover letter to insistcommunications@gmail.com, stating the position applied for in the subject line. Recruitment is urgent.',
  description: 'InSIST Global ("Solving local challenges with technology") is hiring a paid, on-site Business Development Intern in The Gambia to support business growth, client acquisition, partner engagement and revenue-generating opportunities. Key responsibilities: lead generation and market research (researching potential clients, identifying new market opportunities and generating qualified leads); partnership support (identifying potential strategic partners and supporting partnership discussions, collaborations and stakeholder engagements); sales pipeline updates (keeping accurate records of leads, client interactions, business opportunities and follow-ups); client outreach and follow-ups (assisting with prospecting, outreach, business meetings, presentations and follow-ups with prospective and existing clients); proposals and contract documentation (assisting with business proposals, quotations, expressions of interest, tender submissions, MoUs and contract documents); business coordination with the Project Officer and relevant teams on client requirements, commercial documentation and engagements; and reporting regularly on business development activities, leads, proposals, client engagements and opportunities.',
  requirements: '• Strong communication and interpersonal skills\n• A proactive, results-oriented individual with initiative\n• Willingness to learn and grow in business development\n• No prior experience required (entry-level)',
  perks: 'Paid internship; mentorship and learning; hands-on experience.',
  postedDate: '2026-11-13',
},
{
  id: 'brand-communications-intern-insist-global',
  title: 'Brand & Communications Intern',
  companyId: 'insist-global',
  location: 'The Gambia',
  category: 'Marketing & Communications',
  type: 'Internship',
  salary: 'Paid internship',
  experience: 'No experience required (entry-level)',
  plan: 'free',
  logo: '',
  applyLink: 'mailto:insistcommunications@gmail.com?subject=Application%20for%20Brand%20%26%20Communications%20Intern',
  applyInfo: 'Send your CV and a cover letter to insistcommunications@gmail.com, stating the position applied for in the subject line. Recruitment is urgent.',
  description: 'InSIST Global ("Solving local challenges with technology") is hiring a paid, on-site Brand & Communications Intern in The Gambia to support its brand, marketing and communications activities and strengthen its visibility, engagement and market presence across digital and offline channels. Key responsibilities: brand management (supporting the development and consistent application of the brand identity across digital platforms and materials); social media content and scheduling (managing LinkedIn, Facebook, Instagram and TikTok, creating content calendars, scheduling posts and monitoring engagement); graphic design (flyers, banners, presentations and advertisements using Canva, Photoshop, Illustrator or similar tools); photography and short-form video (capturing and editing photos, short videos, reels and event highlights); copywriting (captions, marketing copy, newsletters and announcements); marketing campaigns (planning and executing digital and physical campaigns, social media ads, product promotions and activations); customer engagement (promotional initiatives to attract customers, generate enquiries and support lead generation); corporate communications (press releases, stakeholder communications and company announcements); events (supporting company events, product launches, exhibitions and brand awareness activities); and performance reporting (tracking social media performance, audience engagement, campaign results and marketing-generated leads, and preparing periodic reports).',
  requirements: '• A creative individual with strong communication and content skills\n• A self-motivated, organised team player\n• Willingness to learn, experiment and contribute fresh ideas\n• Familiarity with design tools such as Canva, Photoshop or Illustrator is an advantage\n• No prior experience required (entry-level)',
  perks: 'Paid internship; mentorship and learning; hands-on experience.',
  postedDate: '2026-11-13',
},
{
  id: 'executive-assistant-tbc',
  title: 'Executive Assistant',
  companyId: 'transgambia-bridge-company',
  company: 'Transgambia Bridge Company Ltd (TBC Ltd)',
  location: 'Bereto, Gambia',
  category: 'Administration',
  type: 'Full-Time',
  deadline: '06 Dec 2026',
  salary: '',
  experience: '5+ years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2024/12/logo-transGambia-bridge-100x85.png',
  applyLink: 'mailto:apply@gamjobs.com?subject=Application%20for%20Executive%20Assistant',
  applyInfo: 'Send your CV, cover letter and copies of relevant documents to apply@gamjobs.com. Deadline: 6 December 2026. Applications are reviewed on a rolling basis and only shortlisted candidates will be contacted.',
  description: 'Transgambia Bridge Company Ltd (TBC Ltd), the special purpose vehicle that operates the Senegambia Bridge under Africa50\'s Asset Recycling Programme, is hiring an Executive Assistant to support the Deputy General Manager. The role covers calendar and correspondence management, document and meeting-material preparation, travel and logistics coordination (flights, hotels, transport for team missions), meeting organisation and minute-taking, records and filing, presentations and briefing materials, monitoring commercial and sector trends, supporting internal events, and office management including coordination with suppliers.',
  requirements: '• Minimum 5 years\' relevant experience in an executive support, executive assistant or administrative role\n• Bachelor\'s degree in Business Administration or a related field; strong academic record preferred\n• Fluent English with strong business writing, proofreading and communication skills\n• Proficiency in Microsoft Word, Excel, PowerPoint and Outlook\n• Able to manage physical and electronic records and prepare professional documents and presentations\n• Willingness to use AI-enabled tools responsibly, verify generated content and observe confidentiality and data-protection requirements\n• Sound judgement, discretion and reliability\n• Desirable: ISO 9001:2015 / quality-management familiarity; document control, action tracking, audits and continuous-improvement experience; digital collaboration or records-management platforms',
  perks: '',
  postedDate: '2026-11-06',
},
{
  id: 'traffic-manager-tbc',
  title: 'Traffic Manager',
  companyId: 'transgambia-bridge-company',
  company: 'Transgambia Bridge Company Ltd (TBC Ltd)',
  location: 'Farafenni, Gambia',
  category: 'Operations',
  type: 'Full-Time',
  deadline: '06 Dec 2026',
  salary: '',
  experience: '10+ years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2024/12/logo-transGambia-bridge-100x85.png',
  applyLink: 'mailto:apply@gamjobs.com?subject=Application%20for%20Traffic%20Manager',
  applyInfo: 'Send your application to apply@gamjobs.com. Deadline: 6 December 2026. Applications are reviewed on a rolling basis and only shortlisted candidates will be contacted.',
  description: 'Transgambia Bridge Company Ltd (TBC Ltd) is hiring a Traffic Manager, reporting to the Deputy General Manager, to ensure the safe, efficient and uninterrupted movement of traffic across the Senegambia Bridge and its access roads. The role leads Control Room operations (CCTV, AI package, vehicle tracking), incident management and emergency response, Patroller and field operations, traffic data and KPI reporting, staff management and training, traffic safety and maintenance coordination (work zones, lane closures), stakeholder coordination with the Gambia Police Force, Fire Brigade, ambulance services and NRA, continuous improvement of traffic plans and SOPs, and management of the TBC vehicle fleet. Direct reports: Traffic Control Room Operators, Mechanic and Patrollers. Shift-based, including weekends and public holidays.',
  requirements: '• Bachelor\'s degree in Civil Engineering, Transport Engineering, Traffic Engineering, Transport Management or a related discipline\n• At least 10 years\' professional experience in traffic operations, transport infrastructure operations, road safety, incident management or highway operations\n• Demonstrable experience supervising operational teams and coordinating field activities\n• Experience in operational reporting, data analysis and performance monitoring\n• Competence with computer applications and operational monitoring systems\n• Desirable: highway, bridge, toll-road or concession operations; training or certification in Traffic Incident Management, Road Safety or Emergency Response; ITS, CCTV and traffic surveillance experience; experience developing traffic management plans and emergency response arrangements',
  perks: '',
  postedDate: '2026-11-06',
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
/* The single open/closed rule for the whole app and the sitemap. A job stays
   open until the end of its deadline day. No deadline means open. */
function ghjParseDeadline(text) {
  if (!text) return null;
  const d = new Date(String(text).replace(/(\d{1,2}) (\w{3,}) (\d{4})/, '$2 $1, $3'));
  if (isNaN(d.getTime())) return null;
  d.setHours(0, 0, 0, 0);
  return d;
}
function ghjJobIsClosed(job, now) {
  if (!job) return false;
  if (job.expired) return true;
  const deadline = ghjParseDeadline(job.deadline);
  if (!deadline) return false;
  const today = now ? new Date(now) : new Date();
  today.setHours(0, 0, 0, 0);
  return deadline < today;
}
function ghjOpenJobs() {
  return JOB_LISTINGS.filter(job => !ghjJobIsClosed(job));
}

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
