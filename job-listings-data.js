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
  id: 'finance-admin-manager-srls',
  title: 'Finance and Administration Manager',
  companyId: 'srls-gambia',
  location: 'Bijilo, Gambia',
  category: 'Finance',
  type: 'Full-Time',
  deadline: '04 Dec 2026',
  salary: '',
  experience: '5+ years (accounting, finance, budgeting, auditing or financial management)',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2025/12/SRLS_Logo-100x100.jpeg',
  applyLink: 'mailto:info@srls.gm?subject=Application%20%E2%80%93%20Finance%20and%20Administration%20Manager',
  applyInfo: 'Email a cover letter, updated CV, copies of relevant academic and professional certificates and the contact details of at least two professional referees to info@srls.gm. Subject line: Application – Finance and Administration Manager. Deadline: Friday, 4 December 2026. Only shortlisted candidates will be contacted. Qualified female candidates are strongly encouraged to apply.',
  description: 'The Students Revolving Loan Scheme (SRLS), a statutory public institution established by an Act of the National Assembly in 2025 to expand equitable access to tertiary, higher, and technical and vocational education through sustainable student financing, is hiring a Finance and Administration Manager, reporting to the Executive Director. The manager leads the Finance and Administration Department, supervises the Finance Assistant and Administrative Assistant, and works closely with the Executive Director and other units to strengthen the Scheme\'s financial sustainability and operational effectiveness. Key responsibilities: leading financial management, budgeting, accounting, cash flow planning and financial reporting; preparing and monitoring annual budgets and providing financial analysis; ensuring compliance with financial regulations, accounting standards, institutional policies and audit requirements; establishing internal financial controls and risk management procedures; coordinating with the Loans Management Unit on loan disbursement, repayment reconciliation and portfolio reporting; overseeing office administration, records, logistics, facilities and assets; coordinating human resource administration; supporting procurement planning and administration; supervising and mentoring staff; supporting resource mobilisation and financial sustainability planning; and preparing periodic reports for Management and the Governing Board.',
  requirements: '• Bachelor\'s degree in Accounting, Finance, Financial Management, Business Administration (Accounting or Finance) or a closely related field; a relevant Master\'s degree is an added advantage\n• A recognised professional accounting qualification such as ACCA, CPA, CIMA or equivalent is highly desirable; candidates actively pursuing one are encouraged to apply\n• Minimum 5 years\' relevant professional experience in accounting, finance, budgeting, auditing or financial management\n• Demonstrated experience in financial reporting, budgeting and accounting systems\n• Experience supervising staff or coordinating financial and administrative functions\n• Experience in public institutions, statutory bodies, development organisations or regulated financial environments is an advantage\n• Proficiency in Microsoft Excel and computerised accounting systems; understanding of financial controls, compliance and audit processes\n• Strong organisational, analytical, problem-solving, communication, interpersonal and supervisory skills; high standards of integrity, professionalism and confidentiality',
  perks: 'Opportunities for continuous professional development, including relevant training, mentoring and support toward professional accounting qualifications (subject to institutional policies and resources); room to grow into greater responsibilities as the Scheme grows.',
  postedDate: '2026-11-20',
},
{
  id: 'finance-manager-crs',
  title: 'Finance Manager',
  companyId: 'catholic-relief-services-crs',
  location: 'Fajara, Gambia',
  category: 'Finance',
  type: 'Full-Time',
  deadline: '04 Dec 2026',
  salary: '',
  experience: '5+ years in a similar position (preferably with an international NGO)',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2020/07/crs-catholic-relief-services-100x100.jpg',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Apply through the CRS Careers portal (Finance Manager – CRS Careers) by 4 December 2026. CRS prioritises citizens/permanent residents of countries where it has offices, and offers are contingent on the ability to legally work in The Gambia.',
  description: 'Catholic Relief Services (CRS) is hiring a Finance Manager for its Country Program in The Gambia to ensure a high level of resource stewardship, strict financial accountability and financial risk management, while strengthening the effectiveness and robustness of the Country Program\'s and its partners\' financial management systems, processes and practices. Key responsibilities: developing and managing financial processes and giving proactive advice and support to managers, staff and subrecipients across the whole project cycle, in compliance with CRS policies, GAAP, donor rules and legal requirements; directing budget development and management (Annual Program Plans and project budgets); ensuring the integrity of accounting information, quality control and a reliable audit trail; leading financial data analysis and projections to support the Senior Management Team and Program/Project Managers; managing and coaching direct reports; overseeing accurate and timely reporting to CP managers, the Regional Office, HQ/Finance, donors and local government entities; assessing and strengthening the financial management capacity of staff and subrecipients; and leading efforts to close audit findings in a timely and sustainable way.',
  requirements: '• B.A. degree in Accounting, Finance, Economics or Business Administration with courses in accounting, or a qualification in accounting (CPA/ACCA or equivalent); MBA or Master\'s degree in a related field with a focus on accounting preferred; a professional accounting certification highly preferred\n• Minimum 5 years\' experience in a similar position, preferably with an international NGO (additional education may substitute for some experience)\n• Excellent analytical skills and sound judgement; very good planning, monitoring and organisational skills\n• Proactive, resourceful, solutions- and results-oriented; able to work collaboratively; ethical conduct\n• Preferred: knowledge of public donors\' regulations; substantial budgeting, budget/expense analysis and accounting experience; knowledge of local tax law and regulatory reporting; staff management experience; strong experience presenting and facilitating on financial management topics\n• Proficiency in MS Office (Excel, Word, PowerPoint, Visio) and web conferencing applications; knowledge of SunSystems or similar financial reporting software highly preferred',
  perks: 'Benefits based on the country of employment; a collaborative, mission-driven work culture committed to improving the lives of the poor.',
  postedDate: '2026-11-20',
},
{
  id: 'engineering-asset-investment-manager-sesco',
  title: 'Engineering Asset & Investment Manager',
  companyId: 'sesco-gambia',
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
  id: 'internal-audit-accounts-assistant-a-reputable-company',
  title: 'Internal Audit & Accounts Assistant',
  companyId: 'a-reputable-company',
  location: 'Banjul, Gambia',
  category: 'Finance',
  type: 'Full-Time',
  deadline: '30 Nov 2026',
  salary: '',
  experience: '2–4 years (accounting, auditing, financial reconciliation or a related role)',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2020/11/images-3-100x100.jpg',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Complete the online application form. Deadline: 30 November 2026. Shortlisted candidates will be required to complete a practical Microsoft Excel and data reconciliation assessment; only shortlisted candidates will be contacted.',
  description: 'An established private-sector company based in Banjul is seeking a motivated, analytical and detail-oriented Internal Audit & Accounts Assistant for a full-time, on-site role. This is not simply a bookkeeping position: the successful candidate will primarily support internal audit, financial verification and operational data reconciliation, while also assisting with routine accounting. Key responsibilities: internal audit and operational reconciliation (reconciling operational reports against invoices, accounting records and supporting documents; reviewing transactions for discrepancies, missing entries and duplicates; investigating unexplained differences; supporting periodic verification of inventory and fixed assets); Excel and data analysis (cleaning, comparing and analysing datasets using formulas, XLOOKUP/VLOOKUP, SUMIFS and PivotTables; preparing reconciliation schedules and management summaries); accounting and financial support (bookkeeping, bank, supplier and customer reconciliations, verifying invoices, receipts and vouchers, month-end support and schedules for external audits); and internal controls and reporting (documenting findings, following up on corrective actions, recommending practical improvements and supporting compliance with company policies).',
  requirements: '• Diploma or Bachelor\'s degree in Accounting, Finance or a related discipline\n• 2–4 years\' relevant experience in accounting, auditing, financial reconciliation or a related role\n• Strong Microsoft Excel proficiency (formulas, lookups, PivotTables, data cleaning and reconciliation) is essential\n• Good understanding of accounting principles, financial transactions and bookkeeping; experience with bank reconciliations, invoice verification and record-keeping\n• Strong numerical, analytical and problem-solving abilities; excellent attention to detail and organisation\n• Able to work independently, manage multiple assignments and meet deadlines; good written and verbal communication\n• Advantage: familiarity with accounting software such as QuickBooks; previous internal audit or operational data analysis experience',
  perks: '',
  postedDate: '2026-11-18',
},
{
  id: 'food-control-director-fsqa',
  title: 'Food Control Director',
  companyId: 'fsqa-gambia',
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
  id: 'digital-channel-manager-reliance-financial-services',
  title: 'Digital Channel Manager',
  companyId: 'reliance-financial-services',
  location: 'Kairaba Avenue, Gambia',
  category: 'IT & Tech',
  type: 'Full-Time',
  deadline: '27 Nov 2026',
  salary: '',
  experience: '5+ years (digital banking, mobile money, payments, fintech or microfinance)',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2022/11/RFS-LOGO-100x100.png',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Submit your application and CV in hard copy, addressed to the HR Manager, Reliance Financial Services, 46a Kairaba Avenue. Deadline: 27 November 2026.',
  description: 'Reliance Financial Services is hiring a Digital Channel Manager, reporting to the Head of Digital Innovation & Technology, to manage and grow its digital channels, including mobile and internet banking, mobile money, wallet services and self-service account opening. The aim is to increase active use and revenue, improve access for underserved customers and maintain reliable services, sound transaction controls and timely customer support. Key responsibilities: managing channel performance and customer adoption (tracking transaction volumes, active customers, fees and commissions; helping customers register and keep using the service; training frontline staff; improving onboarding for women\'s finance groups, rural customers and other underserved segments); delivering new services and managing integrations (self-service account opening, wallet, bank-to-wallet and wallet-to-bank transfers, remittance payouts and bill payments through Gamswitch; coordinating with partners; leading business user acceptance testing); overseeing daily operations, reconciliation and settlement (monitoring channel availability and failed or pending transactions, daily, weekly and month-end reconciliations, partner settlements and float limits); and maintaining control, reporting and team readiness (operating procedures, Central Bank of The Gambia compliance, tracking audit actions, monthly digital channels dashboard, quarterly Board reporting, and coaching assigned staff).',
  requirements: '• Bachelor\'s degree in Banking and Finance, Business Administration, Information Technology or a related field, or equivalent relevant experience\n• At least 5 years\' relevant experience in digital banking, mobile money, payments, fintech or microfinance, including responsibility for a channel, service or team\n• Practical experience in transaction monitoring, reconciliation, settlement, customer issue resolution and partner management\n• Experience defining business requirements, leading user acceptance testing or coordinating service rollouts\n• Familiarity with BankOne and The Gambia\'s payments ecosystem is desirable\n• Strong analytical, reporting and communication skills\n• Proficiency in English is required; a Gambian language is an advantage',
  perks: '',
  postedDate: '2026-11-13',
},
{
  id: 'nurse-early-screening-ncd-defeat-ncd',
  title: 'Nurse – Early Screening Programme for NCDs',
  companyId: 'defeat-ncd-partnership',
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
  id: 'hydraulic-modeler-nawec',
  title: 'Hydraulic Modeler',
  companyId: 'nawec-gambia',
  location: 'Westfield, Gambia',
  category: 'Engineering',
  type: 'Full-Time',
  deadline: '23 Nov 2026',
  salary: '',
  experience: '3–5+ years (water supply hydraulic modelling and master planning)',
  plan: 'free',
  logo: '',
  applyLink: 'mailto:recruitment@nawec.gm?subject=Application%20for%20Hydraulic%20Modeler',
  applyInfo: 'Email a cover letter and updated CV in PDF format to recruitment@nawec.gm, stating the position applied for in the subject line. Deadline: 23 November 2026. Open to Gambian nationals only. Only shortlisted candidates will be contacted.',
  description: 'NAWEC is hiring a Hydraulic Modeler, reporting to the Manager – Projects and Planning in the Water & Sewerage Business Unit, to develop, maintain and operate water supply hydraulic models and contribute to operational improvement initiatives and CAPEX proposals. The role supports evidence-based planning, optimisation of water distribution networks and efficient water service delivery across NAWEC\'s service areas. Key duties: project-managing the model build; building, calibrating and maintaining hydraulic models for water supply and sewerage systems; using models to establish network performance and identify operational issues; supporting the water distribution team with asset and modelling data; assisting strategic network planning, O&M strategies, level-of-service evaluations, risk/criticality prioritisation and rehabilitation or replacement strategies; supporting development controls and demand management; preparing management reports; mentoring junior team members; and acting as an internal technical resource on network performance.',
  requirements: '• Bachelor\'s degree in a related technical field such as Engineering or Environmental Science\n• 3–5+ years\' progressive water supply hydraulic modelling and master planning experience\n• Understanding of water systems hydraulics and strong analytical and problem-solving skills\n• Ability to prepare and present technical reports, train staff and manage stakeholders\n• Commitment to staying current with industry trends in engineering and hydraulic modelling',
  perks: '',
  postedDate: '2026-11-09',
},
{
  id: 'executive-assistant-tbc',
  title: 'Executive Assistant',
  companyId: 'transgambia-bridge-company',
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
{
  id: 'business-development-assistant-front-office',
  title: 'Business Development Assistant (Front Office)',
  companyId: 'a-reputable-company',
  location: 'Brusubi, Gambia',
  category: 'Business Development',
  type: 'Full-Time',
  deadline: '05 Dec 2026',
  salary: '',
  experience: '2+ years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2026/02/nt-100x100.jpg',
  applyLink: 'mailto:enquiries@niftyict.com?subject=Application%20for%20Business%20Development%20Assistant',
  applyInfo: 'Submit your cover letter, CV and any supporting documents to enquiries@niftyict.com no later than 5 December 2026. Only shortlisted candidates will be contacted.',
  description: 'A Brusubi-based ICT company is hiring a Business Development Assistant (Front Office) to combine front-desk duties with sales and marketing support. Duties include answering phones and directing calls, greeting visitors, handling enquiries and brochures, taking messages, receiving packages and mail, office correspondence and registers, supervising the cleaner, assisting with student registration, class scheduling and certificate issuing, in-office sales and telemarketing, updating price lists, registering incoming and outgoing equipment for the support department, assisting Finance with debt recovery, payments and receipting, maintaining the job-card file, monitoring the enquiries inbox, communicating with local suppliers, supporting the marketing plan, and updating the website, social media, photo library and sales statistics database.',
  requirements: '• Bachelor\'s degree in Business Administration, Marketing, Management or a related field\n• At least 2 years\' experience in business development, customer service, sales, administration or front office operations\n• Excellent communication, interpersonal and customer service skills\n• Good knowledge of Microsoft Office and general administrative procedures\n• Strong organisational, planning and multitasking abilities\n• Proactive, self-motivated, reliable, detail-oriented and results-driven; able to work independently, under pressure and to deadlines\n• Professionalism, discretion and confidentiality',
  perks: '',
  postedDate: '2026-11-05',
},
{
  id: 'partner-operations-representative-wave',
  title: 'Partner Operations Representative',
  companyId: 'wave',
  location: 'Kotu, Gambia',
  category: 'Operations',
  type: 'Full-Time',
  deadline: '05 Dec 2026',
  salary: 'Competitive, calculated using a transparent formula',
  experience: '2+ years (Customer Service, Back Office)',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2024/05/wve-100x100.png',
  applyLink: 'https://www.wave.com/en/careers/job/6197601004?gh_jid=6197601004',
  applyInfo: 'Submit your resume via https://www.wave.com/en/careers/job/6197601004?gh_jid=6197601004.',
  description: 'Wave, the mobile-money company working to make Africa the first cashless continent, is hiring a permanent Partner Operations Representative in Kotu. In the integration team, you will help incorporate bill-pay functionality into Wave\'s apps, maintain the reliability of these features, ensure sufficient funding for business accounts and nurture partner relationships. Duties include managing operationally escalated cases from Support, interpreting user information, analysing data in Periscope, providing operational support and streamlining payment management, communicating clearly with users on issues and claims, escalating cases, claims and outages to partners, keeping organised records, and communicating requirements to the engineering team without needing product-manager intervention. Work authorisation in The Gambia is required.',
  requirements: '• University degree in IT, finance or a related discipline\n• 2+ years\' experience in a comparable position (Customer Service, Back Office)\n• Basic technical knowledge and sense of ownership\n• Highly organised, independent and self-driven\n• Fluency in English and local languages\n• Advantages: banking, financial-institution, mobile-wallet or money-transfer background; SQL proficiency (not mandatory)',
  perks: 'Competitive salary; generous health insurance for you and your dependents; parental leave (26 weeks for mothers, 4 weeks for fathers) and subsidised child care; airtime; free food and a beautiful office.',
  postedDate: '2026-11-05',
},
{
  id: 'executive-assistant-ceo-bicc',
  title: 'Executive Assistant to the Chief Executive Officer',
  companyId: 'banjul-international-convention-centre-bicc',
  location: 'Bijilo, Gambia',
  category: 'Administration',
  type: 'Full-Time',
  deadline: '30 Nov 2026',
  salary: '',
  experience: '3+ years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2026/07/BICC-100x100.jpg',
  applyLink: 'mailto:ebrimak.jatta@biccgm.com?subject=Application%20for%20Executive%20Assistant%20to%20the%20CEO',
  applyInfo: 'Email your CV and cover letter to ebrimak.jatta@biccgm.com, or deliver hard copies to the Sir Dawda Kairaba Jawara International Conference Centre (SDKJ-ICC), Bijilo. Deadline: 30 November 2026. Only shortlisted candidates will be contacted.',
  description: 'Banjul International Convention Centre Limited (BICC Ltd) is hiring an Executive Assistant to the CEO, based at the SDKJ International Conference Centre in Bijilo, to provide high-level administrative, executive and coordination support. Duties include managing the CEO\'s diary, appointments and engagements; preparing correspondence, reports, briefing notes, presentations and speeches; supporting Management and Board meetings and following up on action points; coordinating communication with internal and external stakeholders; supporting VIP visits, official functions, conferences and BICC events; managing confidential records; coordinating travel and logistics; research and briefs; and special assignments. Flexibility to work beyond normal hours for official events is required.',
  requirements: '• Bachelor\'s degree, HND or Diploma in Business Administration, Management, Public Administration, Communications, Office Administration or a related field\n• At least 3 years\' experience in executive assistance, administration, management support or a similar role\n• Advantage: experience supporting a senior executive, CEO, Managing Director or Board; hospitality, events, government, corporate or international-organisation experience is desirable\n• Excellent communication, writing, editing and document-preparation skills\n• High level of confidentiality, integrity and professionalism\n• Strong organisation, time management and attention to detail; good knowledge of Microsoft Office\n• Strong stakeholder-management skills; able to work independently and meet deadlines',
  perks: '',
  postedDate: '2026-11-05',
},
{
  id: 'call-center-agents-comium',
  title: 'Call Center Agents (8 Positions)',
  companyId: 'comium-gambia',
  company: 'Comium',
  industry: 'Telecommunications',
  location: 'Gambia',
  category: 'Customer Service',
  type: 'Full-Time',
  deadline: '',
  salary: '',
  experience: '1–2 years',
  plan: 'free',
  logo: 'https://portal.powertec.com.au/sites/default/files/styles/scale_square/public/2024-01/Comium-logo.jpg.webp?itok=lIb8tZVm',
  applyLink: 'https://comium.gm',
  applyInfo: 'Email your application to hr@comium.gm or apply via comium.gm. Rolling applications — no fixed deadline. Comium is an equal opportunity employer.',
  description: 'Comium is hiring 8 Call Center Agents across Customer Service, Sales and Retail Operations. Passionate about customer service? Join the Comium team and help deliver exceptional customer experiences.',
  requirements: '• Relevant certificate or diploma\n• 1–2 years of experience in Customer Service, Sales, or Call Center Operations\n• Strong communication and problem-solving skills\n• Fluency in English and at least two local languages',
  perks: '',
  postedDate: '2026-10-28',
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
