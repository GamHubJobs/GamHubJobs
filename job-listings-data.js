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
  id: 'me-assistant-roots-project',
  title: 'M&E Assistant (Consultant)',
  companyId: 'roots-project-gambia',
  location: 'Abuko, Gambia',
  category: 'IT & Tech',
  type: 'Contract',
  deadline: '06 Nov 2026',
  salary: '',
  experience: '5+ years (MIS management, .NET Framework)',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2026/06/roots_logo_main_522x179-100x100.png',
  applyLink: 'mailto:procurement@rootsprojectgm.com?cc=b.saidy@rootsprojectgm.com&subject=Application%20for%20M%26E%20Assistant%20(Consultant)',
  applyInfo: 'Email your Application Letter and CV to procurement@rootsprojectgm.com, copying b.saidy@rootsprojectgm.com. Deadline: Friday, 6 November 2026 at 16:00 hrs.',
  description: 'The Resilience of Organisations for Transformative Smallholder Agriculture (ROOTS) Project is hiring a short-term M&E Assistant (Consultant), reporting to the Planning, M&E Officer (PM&EO), to support the design, operation and maintenance of the project\'s digital MIS / M&E database and interactive dashboard. The role ensures data quality, consistency and accessibility across regions, and supports data collection, storage, analysis, visualization and reporting. Key duties: operating, maintaining and troubleshooting the ROOTS M&E/MIS platform; ensuring timely data synchronization between field collection tools and central databases; regular updates, backups and version upgrades; first-line IT support for digital data collection devices; managing the flow of project data from field to central databases; supporting data cleaning, validation and aggregation for quarterly and annual progress reports; operating and updating interactive KPI dashboards; training and mentoring regional staff and field assistants on data collection tools and MIS usage; field missions for troubleshooting and hands-on coaching; liaising with regional coordinators and technical specialists; and contributing to baseline, midline and endline surveys and special studies. Deliverables: an operational MIS and dashboard system with regular data updates, monthly data quality assurance reports, and contributions to quarterly and annual M&E progress reports.',
  requirements: '• Bachelor\'s degree in IT, Computer Science, Software Engineering, social sciences or a related field; OR a Diploma in a related field with at least 2 additional years of relevant experience; OR a technical certificate in software engineering plus 5 years of MIS management experience may be considered\n• Minimum 5 years\' experience in MIS management using the Dot Net Framework\n• At least 2 years\' experience in programming (JavaScript) and SQL Server\n• Experience with interactive dashboards\n• Experience in device management, database backup and user registration\n• Desirable: prior experience with government, IFAD, UN or donor-funded agriculture projects\n• Advantage: proficiency in Kobo Collect, SurveyCTO or ODK\n• Strong analytical and troubleshooting skills; proficiency in Power BI or similar data visualization platforms\n• Excellent communication and coordination skills',
  perks: '',
  postedDate: '2026-10-30',
},
{
  id: 'it-assistant-nhrc',
  title: 'Information Technology Assistant',
  companyId: 'national-human-rights-commission-nhrc',
  company: 'National Human Rights Commission (NHRC)',
  industry: 'Government / Human Rights',
  location: 'Kotu, Gambia',
  category: 'IT & Tech',
  type: 'Full-Time',
  deadline: '13 Nov 2026',
  salary: '',
  experience: '3–5 years',
  plan: 'free',
  logo: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcReUH2w2RkRbnJ-XzjN-slT9N3-dLjF2tmD1NxXthtlnA&s=10',
  applyLink: 'mailto:advert@gm-nhrc.org',
  applyInfo: 'Email your application to advert@gm-nhrc.org or hand-deliver it to the NHRC National Secretariat, Kotu (opposite DSTV). Address it to the Executive Secretary, National Human Rights Commission, and mark it \"Application for Information Technology Assistant\". Include supporting documents and the names and contact details of two referees. Deadline: Friday, 13 November 2026 at 12pm. Late or incomplete applications will not be considered; only shortlisted candidates will be contacted. Tel: 4461713 / 4461717.',
  description: 'The National Human Rights Commission (NHRC) is hiring an Information Technology Assistant to provide first-line technical support and keep the Commission\'s computing systems running smoothly. Reporting to the Senior IT Officer, the IT Assistant supports the management and maintenance of the NHRC\'s IT infrastructure, including LAN, telephony and telecom systems, internet access, audiovisual and conferencing equipment, servers and cloud-based solutions. Key duties: user support and basic computer, printer and hardware repair; network and connectivity troubleshooting (LAN/WAN/Wi-Fi); installing and configuring hardware, software and mobile devices; IT security, antivirus updates and routine data backups; IT asset and licence inventory management; maintaining Microsoft 365 and email systems, including shared Outlook/Teams calendars and cloud storage; preventive maintenance and a knowledge base of recurring issues; performance reports; staff training in ICT and cybersecurity; and supporting the technical upkeep of the Commission\'s website and online portals, alongside CCTV support. The NHRC is an equal-opportunity employer and female candidates are strongly encouraged to apply. A competitive compensation and benefits package will be offered.',
  requirements: '• Bachelor\'s degree in Information Technology, Information Systems, Computer Science or a related field with at least 3 years\' relevant experience in IT support, network administration or systems administration; OR a Diploma in the same fields with at least 5 years\' professional experience\n• Strong working knowledge of operating systems (Windows, Linux, macOS), computer networking, computer security and Microsoft 365 administration\n• Basic hardware repair and troubleshooting skills and familiarity with cybersecurity tools\n• Strong analytical, diagnostic and problem-solving abilities and excellent interpersonal skills\n• Strong knowledge of IT infrastructure, including servers, network infrastructure, wireless applications and security systems\n• Knowledge of data protection regulations and compliance requirements\n• Preferred certifications: CompTIA A+, Network+, CCNA, Microsoft Certified Professional (MCP), Azure Administrator\n• Added advantages: web and application development, website hosting and maintenance, full-stack development, Java and Python, Git and DevOps practices, audiovisual and interactive technologies',
  perks: '',
  postedDate: '2026-10-28',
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
  id: 'deputy-ceo-szrecc',
  title: 'Deputy Chief Executive Officer (Grade 11.1)',
  companyId: 'sheikh-zayed-regional-eye-care-centre-szrecc',
  company: 'Sheikh Zayed Regional Eye Care Centre (SZRECC)',
  industry: 'Healthcare',
  location: 'Kanifing, Gambia',
  category: 'Operations',
  type: 'Full-Time',
  deadline: '10 Nov 2026',
  salary: '',
  experience: 'Senior management experience',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2025/11/images-100x100.png',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Submit a cover letter and detailed CV, clearly indicating the position you are applying for, to the Chief Executive Officer, Sheikh Zayed Regional Eye Care Centre (next to Kanifing General Hospital), Kanifing, The Gambia. Applications must be delivered in person to the SZRECC office. Deadline: 10 November 2026. Only candidates shortlisted for interviews will be contacted. For inquiries, call (220) 872 0887 / 833 2043.',
  description: 'The Sheikh Zayed Regional Eye Care Centre (SZRECC) is hiring a Deputy Chief Executive Officer (Grade 11.1). The Deputy CEO reports directly to the CEO and is accountable to the CEO for the performance of assigned responsibilities and the implementation of delegated decisions. The role oversees day-to-day administration and operations so that services are safe, timely, efficient and patient-centred, and ensures that administrative and operational activities comply with applicable laws, regulations, institutional policies, professional requirements, partner conditions and approved procedures. SZRECC is committed to promoting diversity and inclusion and encourages all qualified individuals to apply.',
  requirements: '• Postgraduate (Master\'s) degree in Health Services Management, Hospital Administration, Public Health, Business Administration, Public Administration or a related discipline\n• Senior management experience, strong operational leadership and the ability to manage a specialised health institution',
  perks: '',
  postedDate: '2026-10-27',
},
{
  id: 'personal-assistant-szrecc',
  title: 'Personal Assistant (Grade 7.1)',
  companyId: 'sheikh-zayed-regional-eye-care-centre-szrecc',
  company: 'Sheikh Zayed Regional Eye Care Centre (SZRECC)',
  industry: 'Healthcare',
  location: 'Kanifing, Gambia',
  category: 'Administration',
  type: 'Full-Time',
  deadline: '10 Nov 2026',
  salary: '',
  experience: '1–3 years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2025/11/images-100x100.png',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Submit a cover letter and detailed CV, clearly indicating the position you are applying for, to Sheikh Zayed Regional Eye Care Centre (next to Kanifing General Hospital), Kanifing, The Gambia. Applications must be delivered in person to the SZRECC office. Deadline: 10 November 2026. Only candidates shortlisted for interviews will be contacted. For inquiries, call (220) 872 0887 / 833 2043.',
  description: 'The Sheikh Zayed Regional Eye Care Centre (SZRECC) is hiring a Personal Assistant (Grade 7.1). The Personal Assistant serves as the first point of contact for the CEO and manages the CEO\'s Office. SZRECC is an equal opportunity employer, committed to promoting diversity and inclusion, and encourages all qualified individuals to apply.',
  requirements: '• Advanced Diploma / HND in Public Administration, Human Resources or a related field\n• Minimum 1 to 3 years\' work experience in personal assistant services',
  perks: '',
  postedDate: '2026-10-27',
},
{
  id: 'social-safeguard-gender-specialist-gbos',
  title: 'Social Safeguard and Gender Specialist',
  companyId: 'gambia-bureau-of-statistics',
  location: 'Bijilo, Gambia',
  category: 'Social Development',
  type: 'Full-Time',
  deadline: '06 Nov 2026',
  salary: '',
  experience: '5+ years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2025/02/GBOS-100x100.jpeg',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Email your application by close of business on Monday 6 November 2026 to mjannehhiswaca@gbosgov.org, smendyhiswaca@gbosgov.org, hydarakutubhiswaca@gbosgov.org, ejabanghiswaca@gbosgov.org and b.baldehyaya@gmail.com. Hard copies can be delivered to Mr. Mohammed L. Janneh, HISWACA Project, Mansa Musa Faal Complex, Bijilo, The Gambia.',
  description: 'The Gambia Bureau of Statistics (GBoS), with World Bank (IDA) support, is hiring a Social Safeguard and Gender Specialist for the Harmonizing and Improving Statistics in West and Central Africa (HISWACA-SOP1) project, which aims to modernize the National Statistical System and improve data quality. Reporting to the Project Coordinator and working closely with the M&E, Environmental and Communication Specialists, the specialist assesses, manages and monitors the social and gender impacts of project activities. The role covers carrying out Social and Gender Impact Assessments, developing the Social Safeguard and Gender Framework and a Gender Mainstreaming Strategy, integrating gender-sensitive indicators into project monitoring and evaluation, leading spot checks on safeguard implementation, preparing monthly, quarterly, biannual and annual safeguard reports, facilitating consultations with communities, local authorities and stakeholders, supporting worker and community grievance mechanisms and the training of regional GRM committee members and focal persons, promoting non-discrimination and compliance with the project Code of Conduct, training project staff and partners, and ensuring safeguarding incidents are handled and reported properly. Duty station: Banjul. Availability: immediate. One-year contract renewable on satisfactory performance, with a 6-month probation. Selection is by national competition.',
  requirements: '• Master\'s degree in Social Sciences, Gender Studies, Social Protection or a related field\n• At least 5 years\' proven experience conducting Social Impact Assessments and developing Social Safeguard Frameworks for development projects\n• In-depth knowledge of the World Bank\'s Environmental and Social Framework (ESF) and gender requirements (or those of other agencies such as the African Development Bank)\n• Knowledge of social and gender employment policies, laws and regulations in The Gambia, including land acquisition and involuntary resettlement procedures\n• Understanding of pastoralist and traditional communities (including transhumance), conflict risks, inclusive engagement practices, gender-related risks and other vulnerable groups\n• Experience in inclusive and accessible public consultations, including complaint management and disclosure mechanisms\n• Knowledge of the Gambian context on gender-based violence, sexual exploitation and abuse, child labour, trafficking, labour exploitation, community health and safety, land and livelihood issues, and youth and women unemployment\n• Strong communication and interpersonal skills; fluent English (written and spoken); knowledge of local languages is an asset\n• Added advantage: previous engagement in establishing Social Safeguard and Gender committee(s)',
  perks: '',
  postedDate: '2026-10-26',
},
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
