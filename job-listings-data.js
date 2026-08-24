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
  id: 'data-analyst-redcross',
  title: 'Data Analyst',
  companyId: 'gambia-red-cross-society',
  location: 'Kanifing, Gambia',
  category: 'IT & Tech',
  type: 'Full-Time',
  deadline: '03 Sep 2026',
  salary: '',
  experience: '3+ years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2022/09/GRCS-Logo-100x92.png',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Send a cover letter and CV to hr@redcross.gm with the subject line "Application for Data Analyst". Two positions available; female candidates strongly encouraged to apply.',
  description: 'GRCS is hiring two Data Analysts to support the IT/IM Unit — collecting, cleaning, analysing and visualising programme, operational and emergency-response data, building dashboards and Power BI reports, and providing real-time analytical support during emergencies via the Emergency Operations Center.',
  requirements: '• Bachelor\'s degree in Computer Science, Statistics, Data Science, GIS, M&E, Information Management, or related field\n• 3+ years in data analysis, business intelligence, M&E, or statistical reporting\n• Experience building dashboards and digital data-collection tools (Kobo Toolbox, Survey123)\n• Strong Excel, Power BI, and SQL skills; GIS/mapping and REST API knowledge a plus\n• Fluent English plus at least two widely spoken local languages',
  perks: '',
  postedDate: '2026-08-21',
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
  id: 'business-development-manager-thehub',
  title: 'Business Development Manager',
  companyId: 'the-hub-ltd',
  location: 'Kairaba Avenue, Gambia',
  category: 'Business Development',
  type: 'Full-Time',
  deadline: '15 Sep 2026',
  salary: '',
  experience: '4–5 years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2026/08/The-Hub-Logo-100x93.jpg',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Submit an updated CV and a brief cover letter to connect@thehub.gm, using "Business Development Manager" as the subject line.',
  description: 'The Hub is hiring a Business Development Manager to lead pursuit of consultancy, training and partnership opportunities, coordinate proposal development, manage the CRM and opportunity pipeline, and supervise Business Development Officers and interns.',
  requirements: '• Bachelor\'s degree in Business Administration, Marketing, Economics, International Development or related field\n• 4–5 years in business development, partnerships, proposal writing, or resource mobilisation\n• Track record coordinating EOIs, concept notes, and technical/financial proposals\n• Experience managing relationships with donors, government and corporate partners\n• Experience supervising a small team an advantage',
  perks: '',
  postedDate: '2026-08-18',
},
{
  id: 'project-officer-qatar-charity',
  title: 'Project Officer',
  companyId: 'qatar-charity',
  location: 'The Gambia',
  category: 'NGO',
  type: 'Full-Time',
  deadline: '25 Aug 2026',
  salary: '',
  experience: '3+ years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2026/02/QC-100x62.webp',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Email applications only to qcgambia@qcharity.org, mentioning Job Code QCG007 in the subject line. Submit a PDF CV, cover letter, and a copy of your passport or national ID. Gambian nationals only.',
  description: 'Qatar Charity is hiring a Project Officer to support planning, implementation, monitoring and reporting of development and humanitarian projects — field visits, donor-compliant reporting, stakeholder coordination, and support to proposal development.',
  requirements: '• Bachelor\'s degree in Project Management, Development Studies, Social Sciences, or related field\n• 3+ years in project management, humanitarian assistance, or development programming\n• Experience with NGOs, international organisations, or donor-funded projects\n• Strong report writing and M&E knowledge\n• Fluent English and Arabic; local language knowledge an asset',
  perks: '',
  postedDate: '2026-08-17',
},
{
  id: 'community-facilitator-wasteaid',
  title: 'Community Facilitator',
  companyId: 'wasteaid',
  location: 'Banjul, Sukuta, Gambia',
  category: 'NGO',
  type: 'Full-Time',
  deadline: '25 Aug 2026',
  salary: '≈ GMD 40,000 / month (GBP 5,000/year gross)',
  experience: '2+ years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2025/02/WasteAid-Green-Square-100x100.png',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Email a CV and a covering letter (max 2 pages) to recruitment@wasteaid.org, using "Community Facilitator – The Gambia" as the subject line. One-year contract, renewable subject to funding.',
  description: 'WasteAid is hiring a Community Facilitator for its First Step Resource Management Programme around the Tanbi Wetlands — supporting field coordination, collector-group development, training, M&E data collection, stakeholder liaison, and basic project finance administration.',
  requirements: '• Diploma/degree or equivalent practical experience, plus 2+ years on field-based NGO or community-development projects\n• Experience mobilising grassroots communities and coordinating training, logistics and reporting\n• Comfortable with basic project admin (expenses, receipts, procurement) and Word/Excel\n• Fluency in Mandinka and/or Wolof plus good spoken/written English\n• Able to travel regularly to project communities',
  perks: 'One-year renewable contract with potential extension subject to funding.',
  postedDate: '2026-08-17',
},
{
  id: 'teacher-glowing-future-academy',
  title: 'Teacher (Early Childhood Development)',
  companyId: 'glowing-future-academy',
  location: 'Bijilo, Gambia',
  category: 'Education',
  type: 'Full-Time',
  deadline: '14 Sep 2026',
  salary: '',
  experience: 'Teaching experience required',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2023/07/1A036608-3C15-4FEB-ADE3-28C6091E54CD-100x71.jpeg',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Send CV and application letter to glofutacad23@gmail.com. For more info call 7108981 / 5820647.',
  description: 'Glowing Future Academy is looking for a passionate early-childhood teacher experienced in Jolly Phonics to join a nurturing classroom environment near the Qatar Embassy in Bijilo.',
  requirements: '• ECD (Early Childhood Development) Certificate required\n• Prior teaching experience\n• Strong written and verbal communication skills\n• Well versed in Jolly Phonics\n• Comfortable working with young children',
  perks: '',
  postedDate: '2026-08-21',
},
{
  id: 'driver-administrative-sicpa',
  title: 'Driver (Administrative)',
  companyId: 'sicpa',
  location: 'Banjul, Gambia',
  category: 'Logistics',
  type: 'Full-Time',
  deadline: '27 Sep 2026',
  salary: '',
  experience: '5+ years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2025/11/image001.gif',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Send CV to Sulayman.Jawo@sicpa.com.',
  description: 'SICPA is hiring a Driver to support general administration and logistics, reporting to the General Manager — official travel, safe transport, and vehicle upkeep, including trips to remote project locations.',
  requirements: '• Valid driver\'s licence (mandatory)\n• 5+ years\' driving experience with a good record\n• Experience driving to remote locations and off-road in difficult conditions\n• Willing to work long, irregular hours including public holidays\n• English a plus; discreet and respectful of confidentiality',
  perks: '',
  postedDate: '2026-08-20',
},
{
  id: 'legal-compliance-officer-gtboard',
  title: 'Legal & Compliance Officer',
  companyId: 'gambia-tourism-board',
  location: 'Kotu, Gambia',
  category: 'Legal',
  type: 'Full-Time',
  deadline: '28 Aug 2026',
  salary: '',
  experience: '5+ years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2020/10/GTBoard-100x111.jpg',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Applications should be addressed to the Director General, Gambia Tourism Board, Kotu West, opposite Logic Petrol Station along the New OIC Road. Gambian nationals only.',
  description: 'GT Board is hiring a Legal & Compliance Officer to draft and review policies, enforce regulatory compliance, advise other departments on contracts and land allocations, and handle legal matters concerning Tourism Development Area (TDA) land.',
  requirements: '• LL.B and B.L required\n• 5+ years\' experience, preferably in a corporate or regulatory setting\n• Strong analytical, decision-making and problem-solving skills\n• Ability to interpret complex legal and regulatory issues\n• High degree of professional ethics and confidentiality',
  perks: '',
  postedDate: '2026-08-20',
},
{
  id: 'qa-benefits-manager-nhia',
  title: 'Quality Assurance and Benefits Manager',
  companyId: 'national-health-insurance-authority',
  location: 'The Gambia',
  category: 'Healthcare',
  type: 'Full-Time',
  deadline: '31 Aug 2026',
  salary: '',
  experience: '5–7 years (incl. 3 years supervisory)',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2026/08/WhatsApp-Image-2026-08-18-at-13.37.45-100x51.jpeg',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Submit applications with copies of relevant certificates and CV to hr@nhia.gm.',
  description: 'NHIA is hiring a Quality Assurance and Benefits Manager to lead quality-assurance frameworks and benefit-package management for contracted healthcare providers — credentialing, performance monitoring, utilisation review, and cross-team coordination with Claims, Actuarial and Finance.',
  requirements: '• Master\'s degree in Health Services Management, Public Health, Medicine, Nursing, Pharmacy, Health Insurance or related field\n• 5–7 years\' relevant experience, including 3 years in a supervisory/managerial role\n• Demonstrated experience in healthcare quality assurance, provider contracting and performance monitoring\n• Health-benefits design/management or claims experience highly desirable',
  perks: '',
  postedDate: '2026-08-18',
},
{
  id: 'senior-qa-officer-nhia',
  title: 'Senior Quality Assurance Officer',
  companyId: 'national-health-insurance-authority',
  location: 'The Gambia',
  category: 'Healthcare',
  type: 'Full-Time',
  deadline: '31 Aug 2026',
  salary: '',
  experience: '3–5 years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2026/08/WhatsApp-Image-2026-08-18-at-13.37.45-100x51.jpeg',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Submit applications with copies of relevant certificates and CV to hr@nhia.gm.',
  description: 'NHIA is hiring a Senior Quality Assurance Officer to conduct facility assessments, clinical audits, and provider-compliance monitoring, analyse quality data, and support corrective and quality-improvement plans.',
  requirements: '• Bachelor\'s degree in Health Services Management, Public Health, Medicine, Nursing, Pharmacy, Allied Health Sciences, or Quality Management\n• 3–5 years\' relevant experience in healthcare, health insurance, or quality assurance\n• Experience in clinical audit and provider monitoring\n• Strong data collection, analysis and reporting skills',
  perks: '',
  postedDate: '2026-08-18',
},
{
  id: 'accountant-gambia-milling',
  title: 'Accountant',
  companyId: 'gambia-milling-corporation',
  location: 'Banjul, Gambia',
  category: 'Finance',
  type: 'Full-Time',
  deadline: '17 Sep 2026',
  salary: '',
  experience: '',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2022/03/GMC-100x76.jpeg',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Send relevant documents to personal.assistant@gmc.gm.',
  description: 'Gambia Milling Corporation is hiring an Accountant to manage accounts payable, supplier and intercompany reconciliations, month-end close support, and monthly financial reporting.',
  requirements: '• Accounting background covering AP, reconciliations, and journal entries\n• Experience supporting month-end close (accruals, provisions)\n• Comfortable preparing financial reports and schedules\n• Strong documentation and filing discipline',
  perks: '',
  postedDate: '2026-08-17',
},
{
  id: 'membership-enrolment-manager-nhia',
  title: 'Membership & Enrolment Manager',
  companyId: 'national-health-insurance-authority',
  location: 'The Gambia',
  category: 'Insurance',
  type: 'Full-Time',
  deadline: '31 Aug 2026',
  salary: '',
  experience: '5–7 years (incl. 3 years supervisory)',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2026/08/WhatsApp-Image-2026-08-18-at-13.37.45-100x51.jpeg',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Submit applications with copies of relevant certificates and CV to hr@nhia.gm.',
  description: 'NHIA is hiring a Membership & Enrolment Manager to lead registration and enrolment strategy, maintain the membership database, run enrolment campaigns, and report on coverage and retention.',
  requirements: '• Master\'s degree in Health Services Management, Public Health, Business Administration, Applied Economics, or related field\n• 5–7 years\' relevant experience, including 3 years supervisory\n• Experience in membership/enrolment, registration, or health insurance functions\n• Data/information management and performance-reporting experience',
  perks: '',
  postedDate: '2026-08-17',
},
{
  id: 'finance-manager-transgambia',
  title: 'Finance Manager',
  companyId: 'transgambia-bridge-company',
  location: 'The Gambia',
  category: 'Finance',
  type: 'Full-Time',
  deadline: '31 Aug 2026',
  salary: '',
  experience: '7+ years (incl. 3 years managerial)',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2024/12/logo-transGambia-bridge-100x85.png',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Send CV to apply@gamjobs.com with subject line "Finance Manager Application – [Your Name]". Rolling basis — no fixed deadline.',
  description: 'TBC Ltd, which operates the Senegambia Bridge concession, is hiring a Finance Manager to lead financial planning and reporting, budget management, cash flow, audits, and the automation of manual finance processes.',
  requirements: '• Master\'s degree in Finance, Accounting, or related field\n• ACCA, CPA, or equivalent required\n• 7+ years\' progressive finance experience, including 3+ years managerial\n• Experience implementing financial software/automation\n• Infrastructure or toll-operations familiarity a plus',
  perks: '',
  postedDate: '2026-08-17',
},
{
  id: 'marketing-manager-choplife-gaming',
  title: 'Marketing Manager',
  companyId: 'choplife-gaming',
  location: 'Standard Chartered House, Kairaba Avenue, Fajara, Gambia',
  category: 'Marketing',
  type: 'Contract',
  deadline: '31 Aug 2026',
  salary: '',
  experience: '',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2026/08/WhatsApp-Image-2026-08-17-at-09.56.34-100x100.jpeg',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Email taylor@choplifegaming.com or call +220 217 6211.',
  description: 'ChopLife Gaming is hiring a Marketing Manager to lead local execution of marketing campaigns — content, social media publishing, influencer/creative coordination, and reporting on campaign results.',
  requirements: '• Strong written and verbal communication skills\n• Strong social media and content experience\n• Able to take projects independently from idea to execution\n• Good stakeholder coordination and planning skills\n• Comfortable in a fast-moving environment',
  perks: '',
  postedDate: '2026-08-17',
},
{
  id: 'nutrition-field-officer-nana',
  title: 'Nutrition Field Officer (NFO)',
  companyId: 'national-nutrition-agency',
  location: 'Bakau, Gambia',
  category: 'Healthcare',
  type: 'Full-Time',
  deadline: '02 Sep 2026',
  salary: '',
  experience: '3+ years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2026/07/nana-100x100.jpg',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Submit an Expression of Interest with CV and credentials to the Director General, National Nutrition Agency, Bertil Harding Highway, Mile 7, Bakau, PMB 162, Banjul. Mark clearly as "Application for the Position of Nutrition Field Officer". Two posts, deployed to URR and WCR.',
  description: 'NaNA is hiring two Nutrition Field Officers to represent the Agency at regional level — supervising nutrition surveillance, BFCI/BFHI/IMAM programme implementation, micronutrient control, community screening, and behaviour-change communication sessions.',
  requirements: '• Bachelor\'s degree in Food Science, Nutrition, Public Health, or related field\n• 3+ years\' relevant work experience\n• Good communication skills and high integrity\n• Fluency in at least 2 local languages\n• Adequate computer literacy',
  perks: '',
  postedDate: '2026-08-14',
},
{
  id: 'research-assistant-gdp-rebasing-gbos',
  title: 'Individual Consultant – Research Assistants, GDP Rebasing',
  companyId: 'gambia-bureau-of-statistics',
  location: 'Kanifing, Gambia',
  category: 'Consulting / Research',
  type: 'Contract',
  deadline: '04 Sep 2026',
  salary: '',
  experience: '',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2025/02/GBOS-100x100.jpeg',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Electronic submissions to mjannehhiswaca@gbosgov.org, smendyhiswaca@gbosgov.org, hydarakutubhiswaca@gbosgov.org or ejabanghiswaca@gbosgov.org. Hard copies may be addressed to Mr. Mohammed L. Janneh, HISWACA Project, Mansa Musa Faal Complex, Bijilo. Clearly indicate "Research Assistant for the GDP Rebasing Exercise" in the subject line or on the envelope.',
  description: 'The Gambia Bureau of Statistics is recruiting Research Assistants under the HISWACA project to support its GDP rebasing exercise (updating the base year from 2013 to 2024) — collecting, entering, cleaning and validating data from enterprises, institutions and households across agriculture, industry and services, under the National Accounts Unit.',
  requirements: '• Bachelor\'s degree in Financial Economics, Accountancy, Statistics, or related field\n• Prior survey or data-collection experience an asset\n• Experience in data entry, validation and cleaning\n• Proficiency in Excel, Access, Stata, SPSS, or similar\n• Strong attention to detail and ability to work under pressure to deadlines',
  perks: '',
  postedDate: '2026-08-24',
},
{
  id: 'radio-producer-presenter-nana',
  title: 'Radio Producer/Presenter',
  companyId: 'national-nutrition-agency',
  location: 'Bakau, Gambia',
  category: 'Communication & Public Relations',
  type: 'Full-Time',
  deadline: '02 Sep 2026',
  salary: '',
  experience: '3+ years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2026/07/nana-100x100.jpg',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Submit an Expression of Interest with CV and copies of certificates to the Director General, National Nutrition Agency, Bertil Harding Highway, Mile 7, Bakau. Mark the envelope "Application for the Radio Producer/Presenter". Two posts, stationed at Kwinella Radio Station (NaNA FM).',
  description: 'NaNA is hiring two Radio Producers/Presenters for its NaNA FM Institutional Radio Station in Kwinella — developing, producing and hosting programming on nutrition, health, education, agriculture and social protection, and engaging audiences via social media, call-ins and SMS.',
  requirements: '• Bachelor\'s degree in Media, Communication, Journalism or related field\n• 3+ years\' relevant work experience\n• Demonstrated radio production and presentation experience\n• Familiarity with audio recording/editing software\n• Fluent in at least two local languages; willing to work flexible/irregular hours',
  perks: '',
  postedDate: '2026-08-14',
},
{
  id: 'technical-consultant-bsf-farming-wasteaid',
  title: 'Technical Consultant – Black Soldier Fly (BSF) Farming Pilot',
  companyId: 'wasteaid',
  location: 'The Gambia',
  category: 'Consulting / Research',
  type: 'Contract',
  deadline: '28 Aug 2026',
  salary: '',
  experience: '3+ years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2025/02/WasteAid-Green-Square-100x100.png',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Submit a CV, covering note, and technical and financial proposal via procurement@wasteaid.org. Deadline Friday 28 August 2026 at 13:00hrs; no late applications accepted.',
  description: 'Under the EU-funded S-Organic project, WasteAid is hiring a Technical Consultant to strengthen and upscale Black Soldier Fly (BSF) farming pilots in Kartong (with NACCO Enterprise) and Yundum (at NARI) — covering site design, substrate formulation, sourcing/colonisation, equipment specification, and hands-on training for around 12 pilot operators, over a 4-month consultancy.',
  requirements: '• Bachelor\'s degree in Entomology, Animal Science, Agronomy, Environmental Science, or related field\n• 3+ years\' hands-on experience establishing/managing BSF production facilities\n• Strong understanding of insect biology, climate control, and waste-to-feed conversion\n• Experience developing technical training materials and coaching staff in low-resource settings\n• Excellent technical writing and communication skills',
  perks: '',
  postedDate: '2026-08-24',
},
{
  id: 'technical-consultant-nari-iso-wasteaid',
  title: 'Technical Consultant – NARI Laboratory ISO Accreditation',
  companyId: 'wasteaid',
  location: 'The Gambia',
  category: 'Consulting / Research',
  type: 'Contract',
  deadline: '28 Aug 2026',
  salary: '',
  experience: '5+ years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2025/02/WasteAid-Green-Square-100x100.png',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Submit a CV, covering note, and technical and financial proposal via procurement@wasteaid.org. Deadline Friday 28 August 2026 at 13:00hrs; no late applications accepted.',
  description: 'Under the EU-funded S-Organic project, WasteAid is hiring a Technical Consultant to guide the National Agricultural Research Institute (NARI) laboratory through ISO/IEC 17025:2017 accreditation for organic fertilizer testing — gap analysis, QMS documentation, staff training, mock audits, and support through the official accreditation audit, over a 4-month consultancy.',
  requirements: '• 5+ years\' experience implementing ISO laboratory accreditation systems\n• Deep knowledge of fertilizer testing methods or agricultural laboratory standards\n• Proven track record guiding organisations to ISO accreditation\n• Strong technical writing and staff-training skills',
  perks: '',
  postedDate: '2026-08-24',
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
