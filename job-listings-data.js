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
      { file: 'job-description.pdf',  label: 'Job Description' },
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
