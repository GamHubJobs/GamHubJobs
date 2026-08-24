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
    id: 'frontend-developer-gamtech',
    title: 'Frontend Developer',
    companyId: 'gamtech-solutions',
    location: 'Banjul, Gambia',
    category: 'IT & Tech',
    type: 'Full-Time',
    deadline: '30 May 2025',
    salary: 'GMD 25,000 – 35,000 / month',
    experience: '2+ years',
    plan: 'free',
    logo: '',
    applyLink: 'https://gamhubjobs.com',
    applyInfo: 'Send your CV and portfolio to careers@gamtech.gm with subject line "Frontend Developer Application". Shortlisted candidates will be contacted within 5 working days.',
    description: 'We are looking for a skilled Frontend Developer to join our growing team. You will build responsive web interfaces using HTML, CSS, and JavaScript frameworks. Strong understanding of UX principles and cross-browser compatibility required. Experience with React or Vue.js is a plus.',
    requirements: '• Bachelor\'s degree in Computer Science, IT, or related field\n• 2+ years of hands-on frontend development experience\n• Proficiency in HTML5, CSS3, and modern JavaScript (ES6+)\n• Experience with at least one JS framework (React, Vue, or Angular)\n• Understanding of responsive design and mobile-first development\n• Familiarity with Git version control\n• Good communication skills in English',
    perks: '• Competitive monthly salary\n• Health insurance coverage\n• Flexible working hours\n• Annual performance bonus\n• Professional development budget\n• Friendly, collaborative team culture',
    documents: [
     { file: 'application-form.pdf', label: 'Application Form' },
    ],
  },
  {
    id: 'digital-marketing-atlantic',
    title: 'Digital Marketing Specialist',
    companyId: 'atlantic-media-group',
    location: 'Serekunda, Gambia',
    category: 'Marketing',
    type: 'Full-Time',
    deadline: '15 May 2025',
    salary: 'GMD 20,000 – 28,000 / month',
    experience: '1–3 years',
    plan: 'free',
    logo: '',
    applyLink: 'https://gamhubjobs.com',
    applyInfo: 'Apply via our website at atlanticmedia.gm/careers or email hr@atlanticmedia.gm with your CV, cover letter, and a portfolio of past campaigns.',
    description: 'We need a creative Digital Marketing Specialist to drive our online presence across multiple brands. Responsibilities include managing social media channels, creating content calendars, running paid ad campaigns on Google and Meta, analysing performance metrics, and producing monthly reports.',
    requirements: '• Degree in Marketing, Communications, or related field\n• 1–3 years of digital marketing experience\n• Hands-on experience with Google Ads and Meta Ads Manager\n• Proficiency in social media management tools\n• Strong copywriting and content creation skills\n• Analytical mindset — comfortable working with data and KPIs',
    perks: '• Creative and energetic work environment\n• Monthly airtime and data allowance\n• Opportunity to manage high-profile campaigns\n• Team outings and company events\n• Clear career progression path',
  },
  {
    id: 'accountant-trust-bank',
    title: 'Accountant',
    companyId: 'trust-bank-gambia',
    location: 'Banjul, Gambia',
    category: 'Finance',
    type: 'Full-Time',
    deadline: '20 May 2025',
    salary: 'GMD 30,000 – 42,000 / month',
    experience: '3+ years',
    plan: 'free',
    logo: '',
    applyLink: 'https://gamhubjobs.com',
    applyInfo: 'Submit applications to recruitment@trustbank.gm. Include your CV, certified copies of qualifications, and a cover letter.',
    description: 'We are seeking a meticulous Accountant to manage financial records, prepare monthly and quarterly reports, and ensure full compliance with Gambian tax regulations and banking standards.',
    requirements: '• Degree in Accounting, Finance, or equivalent professional qualification (ACCA, CPA)\n• Minimum 3 years of accounting experience, preferably in a banking environment\n• Proficiency in accounting software (Sage, QuickBooks, or similar)\n• Strong knowledge of IFRS and local tax regulations\n• High level of accuracy and attention to detail',
    perks: '• Competitive salary with annual increments\n• Comprehensive medical benefits\n• Pension and retirement scheme\n• Staff banking benefits\n• Structured training and career development programme',
  },
  {
    id: 'graphic-designer-saul',
    title: 'Graphic Designer',
    companyId: 'saul-creative-studio',
    location: 'Bakau, Gambia',
    category: 'Design',
    type: 'Part-Time',
    deadline: '10 May 2025',
    salary: 'GMD 8,000 – 12,000 / month (part-time)',
    experience: '1+ year',
    plan: 'free',
    logo: '',
    applyLink: 'https://gamhubjobs.com',
    applyInfo: 'Email hello@saulcreative.gm with the subject "Graphic Designer Application". Attach your portfolio (PDF or link), CV, and brief cover note.',
    description: 'Looking for a talented Graphic Designer to support our boutique studio on a part-time basis (20 hours/week). You will produce brand identities, social media visuals, print materials, and web graphics for our diverse client base.',
    requirements: '• Portfolio demonstrating strong visual design skills\n• Proficiency in Adobe Creative Suite (Illustrator, Photoshop, InDesign)\n• Understanding of brand consistency and typography\n• Ability to work independently and meet deadlines\n• Knowledge of basic print production standards',
    perks: '• Flexible part-time schedule\n• Creative, inspiring studio environment\n• Exposure to diverse client briefs\n• Mentorship from senior designers\n• Potential to transition to full-time role',
  },
  {
    id: 'programme-officer-actionaid',
    title: 'Programme Officer',
    companyId: 'actionaid-gambia',
    location: 'Banjul, Gambia',
    category: 'NGO',
    type: 'Full-Time',
    deadline: '25 May 2025',
    salary: 'Competitive (based on ActionAid salary scale)',
    experience: '3–5 years',
    plan: 'free',
    logo: '',
    applyLink: 'https://gamhubjobs.com',
    applyInfo: 'Applications must be submitted through ActionAid\'s online recruitment portal at actionaid.org/gambia/careers.',
    description: 'ActionAid Gambia is recruiting a Programme Officer to coordinate and implement community development projects focusing on gender equality, food security, and youth empowerment.',
    requirements: '• Bachelor\'s degree in Development Studies, Social Sciences, or related field\n• Minimum 3 years of programme management experience in the development sector\n• Proven experience in project monitoring, evaluation, and reporting\n• Strong budget management and financial literacy\n• Excellent report writing skills in English',
    perks: '• Salary aligned with international NGO standards\n• Health and life insurance\n• Annual leave and generous parental leave\n• Pension contribution\n• Training and capacity building opportunities',
  },
  {
    id: 'it-support-gamcel',
    title: 'IT Support Technician',
    companyId: 'gamcel-telecommunications',
    location: 'Brikama, Gambia',
    category: 'IT & Tech',
    type: 'Full-Time',
    deadline: '18 May 2025',
    salary: 'GMD 18,000 – 24,000 / month',
    experience: '1–2 years',
    plan: 'free',
    logo: '',
    applyLink: 'https://gamhubjobs.com',
    applyInfo: 'Send your CV and copies of relevant certifications to jobs@gamcel.gm.',
    description: 'We are hiring an IT Support Technician to maintain hardware, software, and network systems across our Brikama operations.',
    requirements: '• HND or degree in IT, Computer Science, or Networking\n• CompTIA A+, Network+, or equivalent certification preferred\n• 1–2 years of IT helpdesk or support experience\n• Knowledge of Windows and Linux operating systems\n• Familiarity with network equipment',
    perks: '• Monthly salary plus annual bonus\n• Staff phone and data plan\n• Transport allowance\n• Medical insurance\n• Internal promotion opportunities',
  },
  {
    id: 'social-media-kairaba',
    title: 'Social Media Manager',
    companyId: 'kairaba-beach-hotel',
    location: 'Kololi, Gambia',
    category: 'Marketing',
    type: 'Remote',
    deadline: '12 May 2025',
    salary: 'GMD 15,000 – 20,000 / month',
    experience: '2+ years',
    plan: 'free',
    logo: '',
    applyLink: 'https://gamhubjobs.com',
    applyInfo: 'Email marketing@kairababeach.gm with your CV and links to social media accounts or campaigns you have managed.',
    description: 'Kairaba Beach Hotel is looking for a skilled Social Media Manager to grow our digital footprint and showcase the best of Gambian hospitality online.',
    requirements: '• 2+ years of social media management experience\n• Proven track record of growing audiences and engagement\n• Strong photography, videography, or content creation skills\n• Experience with social scheduling tools\n• Excellent written English and storytelling ability',
    perks: '• Fully remote position\n• Complimentary stays at the hotel\n• Performance-based bonus\n• Exposure to international tourism market\n• Creative freedom to build the brand\'s digital identity',
  },
  {
    id: 'software-intern-qcell',
    title: 'Software Engineer Intern',
    companyId: 'qcell-gambia',
    location: 'Banjul, Gambia',
    category: 'IT & Tech',
    type: 'Internship',
    deadline: '8 May 2025',
    salary: 'GMD 5,000 / month (stipend)',
    experience: 'Student / Graduate',
    plan: 'free',
    logo: '',
    applyLink: 'https://gamhubjobs.com',
    applyInfo: 'Apply by emailing internships@qcell.gm with your CV, a brief motivation letter, and your GitHub profile or code samples if available.',
    description: 'QCell is offering a 3-month paid software engineering internship for final-year university students or recent graduates.',
    requirements: '• Currently enrolled in final year of Computer Science, IT, or Software Engineering — OR recent graduate (within 12 months)\n• Knowledge of at least one programming language: Python, JavaScript, or Java\n• Understanding of basic data structures and algorithms\n• Familiarity with Git and version control',
    perks: '• Monthly stipend of GMD 5,000\n• Mentorship from senior QCell engineers\n• Real project experience for your portfolio\n• Certificate of completion\n• High-performing interns considered for full-time roles',
  },
  {
    id: 'hr-officer-gra',
    title: 'HR Officer',
    companyId: 'gambia-revenue-authority',
    location: 'Banjul, Gambia',
    category: 'HR',
    type: 'Full-Time',
    deadline: '22 May 2025',
    salary: 'Government pay scale (Grade 8–10)',
    experience: '3+ years',
    plan: 'free',
    logo: '',
    applyLink: 'https://gamhubjobs.com',
    applyInfo: 'Submit a completed application form (available at gra.gm/careers), certified copies of your certificates, and a cover letter to hr@gra.gm.',
    description: 'The Gambia Revenue Authority is recruiting an HR Officer to support all aspects of human resource management including talent acquisition, onboarding, staff training coordination, performance management, and policy compliance.',
    requirements: '• Degree in Human Resource Management, Business Administration, or related field\n• Minimum 3 years of HR generalist experience\n• Thorough knowledge of the Gambia Labour Act\n• Experience with recruitment, performance appraisal systems, and payroll coordination\n• High level of confidentiality and professional integrity',
    perks: '• Government pension and benefits scheme\n• Paid annual and sick leave\n• Professional training sponsorship\n• Stable public sector employment',
  },
  {
    id: 'clinical-nurse-rvth',
    title: 'Clinical Nurse',
    companyId: 'rvth-royal-victoria-hospital',
    location: 'Banjul, Gambia',
    category: 'Healthcare',
    type: 'Full-Time',
    deadline: '28 May 2025',
    salary: 'Government health sector pay scale',
    experience: '2+ years',
    plan: 'free',
    logo: '',
    applyLink: 'https://gamhubjobs.com',
    applyInfo: 'Applications must be submitted in person to the Nursing Administration Office at RVTH, Banjul.',
    description: 'RVTH is seeking experienced Clinical Nurses to join various wards including Medical, Surgical, Paediatrics, and Maternity.',
    requirements: '• Diploma or Bachelor\'s degree in Nursing\n• Valid nursing licence registered with the Gambia Nurses and Midwives Council\n• Minimum 2 years of clinical nursing experience\n• Strong patient assessment and care planning skills\n• BLS/CPR certification preferred',
    perks: '• Government salary and allowances\n• Medical and pension benefits\n• Opportunities for specialist training\n• Supportive multidisciplinary team environment',
  },
  {
    id: 'teacher-nusrat',
    title: 'Secondary School Teacher',
    companyId: 'nusrat-senior-secondary-school',
    location: 'Banjul, Gambia',
    category: 'Education',
    type: 'Full-Time',
    deadline: '5 June 2025',
    salary: 'GMD 12,000 – 16,000 / month',
    experience: '1+ year',
    plan: 'free',
    logo: '',
    applyLink: 'https://gamhubjobs.com',
    applyInfo: 'Submit your application letter, CV, certified copies of certificates, and two references to the Principal\'s Office.',
    description: 'We are hiring qualified, passionate teachers for Mathematics and English Language at senior secondary level (Grades 10–12).',
    requirements: '• Bachelor\'s degree in Education (Mathematics or English)\n• Registration with the Teaching Service Commission (TSC) or eligibility to register\n• Minimum 1 year of classroom teaching experience at secondary level\n• Strong classroom management skills',
    perks: '• Competitive salary\n• Long vacation benefits (school calendar)\n• Professional development and training\n• Supportive school leadership',
  },
  {
    id: 'uiux-designer-africell',
    title: 'UI/UX Designer',
    companyId: 'africell-gambia',
    location: 'Banjul, Gambia',
    category: 'Design',
    type: 'Contract',
    deadline: '16 May 2025',
    salary: 'GMD 35,000 – 50,000 / month (6-month contract)',
    experience: '3+ years',
    plan: 'free',
    logo: '',
    applyLink: 'https://gamhubjobs.com',
    applyInfo: 'Email talent@africell.gm with the subject "UI/UX Designer – Contract". Include your CV, Figma portfolio link or case studies, and your earliest available start date.',
    description: 'Africell Gambia seeks a UI/UX Designer on a 6-month contract to lead the redesign of key customer-facing digital products including our mobile app and self-care portal.',
    requirements: '• 3+ years of professional UI/UX design experience\n• Strong Figma skills — prototyping, components, auto-layout\n• Portfolio demonstrating mobile app and web design projects\n• Experience conducting user research and usability testing\n• Understanding of accessibility standards (WCAG)',
    perks: '• Highly competitive contract rate\n• Work on products used by millions of Gambians\n• Modern office with great facilities\n• Potential for contract renewal or permanent offer',
  },
  // --- new jobs from the Aug 2026 gamjobs.com batch ---
{
  id: 'data-analyst-redcross',
  title: 'Data Analyst',
  companyId: 'gambia-red-cross-society',
  location: 'Kanifing, Gambia',
  category: 'IT & Tech',
  type: 'Full-Time',
  deadline: '03 Sep 2026',
  salary: 'Not specified (GRCS salary scale)',
  experience: '3+ years',
  plan: 'free',
  logo: '',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Send a cover letter and CV to hr@redcross.gm with the subject line "Application for Data Analyst". Two positions available; female candidates strongly encouraged to apply.',
  description: 'GRCS is hiring two Data Analysts to support the IT/IM Unit — collecting, cleaning, analysing and visualising programme, operational and emergency-response data, building dashboards and Power BI reports, and providing real-time analytical support during emergencies via the Emergency Operations Center.',
  requirements: '• Bachelor\'s degree in Computer Science, Statistics, Data Science, GIS, M&E, Information Management, or related field\n• 3+ years in data analysis, business intelligence, M&E, or statistical reporting\n• Experience building dashboards and digital data-collection tools (Kobo Toolbox, Survey123)\n• Strong Excel, Power BI, and SQL skills; GIS/mapping and REST API knowledge a plus\n• Fluent English plus at least two widely spoken local languages',
  perks: 'Not specified in the posting.',
  postedDate: '2026-08-21',
},
{
  id: 'intern-data-scientist-acrometrics',
  title: 'Intern Data Scientist / Statistician',
  companyId: 'acrometrics-consultancy',
  location: 'Kairaba Avenue, Gambia',
  category: 'IT & Tech',
  type: 'Internship',
  salary: 'Stipend (amount confirmed in offer letter)',
  experience: 'Final-year student / recent graduate',
  plan: 'free',
  logo: '',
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
  salary: 'Not specified',
  experience: '4–5 years',
  plan: 'free',
  logo: '',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Submit an updated CV and a brief cover letter to connect@thehub.gm, using "Business Development Manager" as the subject line.',
  description: 'The Hub is hiring a Business Development Manager to lead pursuit of consultancy, training and partnership opportunities, coordinate proposal development, manage the CRM and opportunity pipeline, and supervise Business Development Officers and interns.',
  requirements: '• Bachelor\'s degree in Business Administration, Marketing, Economics, International Development or related field\n• 4–5 years in business development, partnerships, proposal writing, or resource mobilisation\n• Track record coordinating EOIs, concept notes, and technical/financial proposals\n• Experience managing relationships with donors, government and corporate partners\n• Experience supervising a small team an advantage',
  perks: 'Not specified in the posting.',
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
  salary: 'Not specified',
  experience: '3+ years',
  plan: 'free',
  logo: '',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Email applications only to qcgambia@qcharity.org, mentioning Job Code QCG007 in the subject line. Submit a PDF CV, cover letter, and a copy of your passport or national ID. Gambian nationals only.',
  description: 'Qatar Charity is hiring a Project Officer to support planning, implementation, monitoring and reporting of development and humanitarian projects — field visits, donor-compliant reporting, stakeholder coordination, and support to proposal development.',
  requirements: '• Bachelor\'s degree in Project Management, Development Studies, Social Sciences, or related field\n• 3+ years in project management, humanitarian assistance, or development programming\n• Experience with NGOs, international organisations, or donor-funded projects\n• Strong report writing and M&E knowledge\n• Fluent English and Arabic; local language knowledge an asset',
  perks: 'Not specified in the posting.',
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
  logo: '',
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
  salary: 'Not specified',
  experience: 'Teaching experience required',
  plan: 'free',
  logo: '',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Send CV and application letter to glofutacad23@gmail.com. For more info call 7108981 / 5820647.',
  description: 'Glowing Future Academy is looking for a passionate early-childhood teacher experienced in Jolly Phonics to join a nurturing classroom environment near the Qatar Embassy in Bijilo.',
  requirements: '• ECD (Early Childhood Development) Certificate required\n• Prior teaching experience\n• Strong written and verbal communication skills\n• Well versed in Jolly Phonics\n• Comfortable working with young children',
  perks: 'Not specified in the posting.',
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
  salary: 'Not specified',
  experience: '5+ years',
  plan: 'free',
  logo: '',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Send CV to Sulayman.Jawo@sicpa.com.',
  description: 'SICPA is hiring a Driver to support general administration and logistics, reporting to the General Manager — official travel, safe transport, and vehicle upkeep, including trips to remote project locations.',
  requirements: '• Valid driver\'s licence (mandatory)\n• 5+ years\' driving experience with a good record\n• Experience driving to remote locations and off-road in difficult conditions\n• Willing to work long, irregular hours including public holidays\n• English a plus; discreet and respectful of confidentiality',
  perks: 'Not specified in the posting.',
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
  salary: 'Not specified',
  experience: '5+ years',
  plan: 'free',
  logo: '',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Applications should be addressed to the Director General, Gambia Tourism Board, Kotu West, opposite Logic Petrol Station along the New OIC Road. Gambian nationals only.',
  description: 'GT Board is hiring a Legal & Compliance Officer to draft and review policies, enforce regulatory compliance, advise other departments on contracts and land allocations, and handle legal matters concerning Tourism Development Area (TDA) land.',
  requirements: '• LL.B and B.L required\n• 5+ years\' experience, preferably in a corporate or regulatory setting\n• Strong analytical, decision-making and problem-solving skills\n• Ability to interpret complex legal and regulatory issues\n• High degree of professional ethics and confidentiality',
  perks: 'Not specified in the posting.',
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
  salary: 'NHIA salary scale',
  experience: '5–7 years (incl. 3 years supervisory)',
  plan: 'free',
  logo: '',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Submit applications with copies of relevant certificates and CV to hr@nhia.gm.',
  description: 'NHIA is hiring a Quality Assurance and Benefits Manager to lead quality-assurance frameworks and benefit-package management for contracted healthcare providers — credentialing, performance monitoring, utilisation review, and cross-team coordination with Claims, Actuarial and Finance.',
  requirements: '• Master\'s degree in Health Services Management, Public Health, Medicine, Nursing, Pharmacy, Health Insurance or related field\n• 5–7 years\' relevant experience, including 3 years in a supervisory/managerial role\n• Demonstrated experience in healthcare quality assurance, provider contracting and performance monitoring\n• Health-benefits design/management or claims experience highly desirable',
  perks: 'Not specified in the posting.',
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
  salary: 'NHIA salary scale',
  experience: '3–5 years',
  plan: 'free',
  logo: '',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Submit applications with copies of relevant certificates and CV to hr@nhia.gm.',
  description: 'NHIA is hiring a Senior Quality Assurance Officer to conduct facility assessments, clinical audits, and provider-compliance monitoring, analyse quality data, and support corrective and quality-improvement plans.',
  requirements: '• Bachelor\'s degree in Health Services Management, Public Health, Medicine, Nursing, Pharmacy, Allied Health Sciences, or Quality Management\n• 3–5 years\' relevant experience in healthcare, health insurance, or quality assurance\n• Experience in clinical audit and provider monitoring\n• Strong data collection, analysis and reporting skills',
  perks: 'Not specified in the posting.',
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
  salary: 'Not specified',
  experience: 'Not specified',
  plan: 'free',
  logo: '',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Send relevant documents to personal.assistant@gmc.gm.',
  description: 'Gambia Milling Corporation is hiring an Accountant to manage accounts payable, supplier and intercompany reconciliations, month-end close support, and monthly financial reporting.',
  requirements: '• Accounting background covering AP, reconciliations, and journal entries\n• Experience supporting month-end close (accruals, provisions)\n• Comfortable preparing financial reports and schedules\n• Strong documentation and filing discipline',
  perks: 'Not specified in the posting.',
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
  salary: 'NHIA salary scale',
  experience: '5–7 years (incl. 3 years supervisory)',
  plan: 'free',
  logo: '',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Submit applications with copies of relevant certificates and CV to hr@nhia.gm.',
  description: 'NHIA is hiring a Membership & Enrolment Manager to lead registration and enrolment strategy, maintain the membership database, run enrolment campaigns, and report on coverage and retention.',
  requirements: '• Master\'s degree in Health Services Management, Public Health, Business Administration, Applied Economics, or related field\n• 5–7 years\' relevant experience, including 3 years supervisory\n• Experience in membership/enrolment, registration, or health insurance functions\n• Data/information management and performance-reporting experience',
  perks: 'Not specified in the posting.',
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
  salary: 'Not specified',
  experience: '7+ years (incl. 3 years managerial)',
  plan: 'free',
  logo: '',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Send CV to apply@gamjobs.com with subject line "Finance Manager Application – [Your Name]". Rolling basis — no fixed deadline.',
  description: 'TBC Ltd, which operates the Senegambia Bridge concession, is hiring a Finance Manager to lead financial planning and reporting, budget management, cash flow, audits, and the automation of manual finance processes.',
  requirements: '• Master\'s degree in Finance, Accounting, or related field\n• ACCA, CPA, or equivalent required\n• 7+ years\' progressive finance experience, including 3+ years managerial\n• Experience implementing financial software/automation\n• Infrastructure or toll-operations familiarity a plus',
  perks: 'Not specified in the posting.',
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
  salary: 'Not specified',
  experience: 'Not specified',
  plan: 'free',
  logo: '',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Email taylor@choplifegaming.com or call +220 217 6211.',
  description: 'ChopLife Gaming is hiring a Marketing Manager to lead local execution of marketing campaigns — content, social media publishing, influencer/creative coordination, and reporting on campaign results.',
  requirements: '• Strong written and verbal communication skills\n• Strong social media and content experience\n• Able to take projects independently from idea to execution\n• Good stakeholder coordination and planning skills\n• Comfortable in a fast-moving environment',
  perks: 'Not specified in the posting.',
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
  salary: 'Not specified',
  experience: '3+ years',
  plan: 'free',
  logo: '',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Submit an Expression of Interest with CV and credentials to the Director General, National Nutrition Agency, Bertil Harding Highway, Mile 7, Bakau, PMB 162, Banjul. Mark clearly as "Application for the Position of Nutrition Field Officer". Two posts, deployed to URR and WCR.',
  description: 'NaNA is hiring two Nutrition Field Officers to represent the Agency at regional level — supervising nutrition surveillance, BFCI/BFHI/IMAM programme implementation, micronutrient control, community screening, and behaviour-change communication sessions.',
  requirements: '• Bachelor\'s degree in Food Science, Nutrition, Public Health, or related field\n• 3+ years\' relevant work experience\n• Good communication skills and high integrity\n• Fluency in at least 2 local languages\n• Adequate computer literacy',
  perks: 'Not specified in the posting.',
  postedDate: '2026-08-14',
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
