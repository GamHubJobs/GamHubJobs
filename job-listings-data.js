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
  id: 'receptionist-nfsc',
  title: 'Receptionist',
  companyId: 'national-food-security-processing-and-marketing-corporation',
  location: 'Banjul, Gambia',
  category: 'Administration',
  type: 'Full-Time',
  deadline: '13 Nov 2026',
  salary: '',
  experience: '2+ years',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2022/09/image005-3-100x100.png',
  applyLink: 'mailto:hr.admin@nfsc.gm?subject=Application%20for%20Receptionist',
  applyInfo: 'Send your CV to hr.admin@nfsc.gm. Deadline: 13 November 2026.',
  description: 'The National Food Security Corporation (NFSC), a state-owned enterprise engaged in wholesale buying, processing and exporting of the country\'s annual groundnut crop, is hiring a Receptionist at Denton Bridge, Banjul, reporting to the Administrative Officer. The Receptionist is the Corporation\'s first point of contact, providing professional customer service, managing front-office activities, attending to visitors and enquiries, and promoting a positive corporate image. Key duties: welcoming visitors, clients and stakeholders courteously; responding promptly to enquiries and handling complaints; managing visitor registration, appointments and incoming correspondence; receiving, screening and directing telephone calls; maintaining accurate records and providing administrative support; handling official information with integrity, discretion and confidentiality; and complying with corporate policies, procedures and security protocols.',
  requirements: '• Diploma in Customer Service, Public Relations, Business Administration, Hospitality Management or another relevant field from a recognised institution\n• At least 2 years\' relevant experience in customer service, client relations, front-office operations or a similar customer-facing role\n• Excellent customer service, interpersonal and verbal/written communication skills\n• Ability to handle enquiries, complaints and challenging situations professionally; good telephone etiquette and active listening\n• Proficiency in Microsoft Office applications\n• Fluency in English; knowledge of local Gambian languages is an added advantage\n• Advantage: professional certification or training in Customer Care, Customer Relations, Front Office Management or Service Excellence',
  perks: '',
  postedDate: '2026-11-09',
},
{
  id: 'institutional-partnerships-fund-development-team-leader-sos',
  title: 'Institutional Partnerships & Fund Development Team Leader',
  companyId: 'sos-childrens-village-gambia',
  location: 'Bakoteh, Gambia',
  category: 'Fundraising & Partnerships',
  type: 'Full-Time',
  deadline: '16 Nov 2026',
  salary: '',
  experience: '5+ years (institutional fundraising, grant management or partnership development)',
  plan: 'free',
  logo: '',
  applyLink: 'mailto:job.apply@sosgambia.org?subject=IPFDMANAGER2026',
  applyInfo: 'Submit a letter of interest, CV and certificates to job.apply@sosgambia.org with the subject line IPFDMANAGER2026. Deadline: 16 November 2026. Only successful candidates will be contacted.',
  description: 'SOS Children\'s Villages in The Gambia is hiring an Institutional Partnerships & Fund Development (IPFD) Team Leader to lead institutional fundraising and secure large-scale, sustainable funding from governments, multilateral agencies, foundations and corporations, while overseeing the Fund Development & Communications (FDC) Department. Reporting to the National Director, the role works closely with all project heads. Key duties: developing and implementing resource mobilisation strategies for institutional donors (EU, UN, bilateral agencies, corporates); leading proposal development, reporting and negotiations; building relationships with government agencies, embassies, INGOs and networks; securing and managing large grants, contracts and multi-year partnerships in compliance with donor requirements; supervising the FDC team and implementing private fundraising strategies; supporting cross-department collaboration; mentoring staff on partnership development, donor stewardship and grant management; and developing annual budgets, forecasts and KPIs for the IPD and FDC streams.',
  requirements: '• Master\'s degree in International Development, Business Management or a closely related field\n• Minimum 5 years\' experience in institutional fundraising (IPD), grant management or partnership development\n• Proven track record of securing high-value grants\n• Experience managing fundraising/communications teams\n• Expertise in proposal writing, donor reporting and contract negotiation\n• Strong networking and stakeholder-management skills\n• Strategic thinker able to balance IPD priorities with FDC oversight\n• Fluency in English (French desirable)',
  perks: 'Competitive salary and benefits package; supportive team environment; opportunity to work for a well-respected NGO.',
  postedDate: '2026-11-09',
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
  id: 'staff-network-security-engineer-qcell',
  title: 'Staff Network Security Engineer',
  companyId: 'qcell-gambia',
  location: 'Gambia',
  category: 'IT & Tech',
  type: 'Full-Time',
  deadline: '11 Nov 2026',
  salary: '',
  experience: '5+ years (incl. 3+ years in telecom, ISP or large enterprise)',
  plan: 'free',
  logo: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRfCSNTxS2y4obfFaz62uLEXIVlmJi88ckC9EJ-nqB5qg&s=10',
  applyLink: 'mailto:recruitment@qgroup.gm?subject=Application%20for%20Staff%20Network%20Security%20Engineer',
  applyInfo: 'Email your CV, copies of academic certificates and evidence of a valid motorcycle riding licence to recruitment@qgroup.gm. Deadline: 11 November 2026.',
  description: 'QCell is hiring a Staff Network Security Engineer to protect and secure its telecom and internet infrastructure, including core networks and enterprise systems. The role includes responding to security incidents, managing vulnerabilities and supporting network reliability. Key responsibilities: designing and maintaining network security across ISP and GSM/LTE/5G systems; investigating security incidents and performing vulnerability assessments; supporting DDoS mitigation, firmware updates and security improvements; and mentoring junior engineers and maintaining technical documentation. Applicants must submit evidence of a valid motorcycle riding licence with their application.',
  requirements: '• Bachelor\'s or Master\'s degree in Computer Science, Telecommunications, Cybersecurity or a related field\n• 5+ years\' network engineering or information security experience, including 3+ years in telecom, ISP or large enterprise environments\n• Strong knowledge of TCP/IP, BGP, OSPF, MPLS, IPv6 and telecom protocols\n• Experience with security tools and scripting in Python, Bash or Go\n• Valid motorcycle riding licence (evidence required with application)\n• Preferred: CISSP, CCNP Security or CCIE certification',
  perks: '',
  postedDate: '2026-11-07',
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
  id: 'accountant-ptpc-sos',
  title: 'Accountant – Professional Training & Production Centre',
  companyId: 'sos-childrens-village-gambia',
  location: 'Bakoteh, Gambia',
  category: 'Finance',
  type: 'Full-Time',
  deadline: '16 Nov 2026',
  salary: '',
  experience: '3+ years',
  plan: 'free',
  logo: '',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Submit a letter of interest, CV, photocopies of certificates and letters of recommendation to job.apply@sosgambia.org with the subject line ACCTPTPC2026. Deadline: 16 November 2026. Only successful candidates will be contacted.',
  description: 'SOS Children\'s Villages in The Gambia is hiring an Accountant for its Professional Training and Production Centre (PTPC), working under the PTPC Coordinator and in close collaboration with the National Office Finance Department. The role keeps the PTPC\'s financial books up to date per KDI accounting procedures, prepares monthly income and expenditure reports and annual budgets, ensures compliance with SOS financial procedures and regulations, maintains accurate transaction records, supports budget tracking and financial monitoring, and helps prepare financial reports for donors and internal stakeholders.',
  requirements: '• Higher education in Accounting (AAT III, CAT III, ACCA I, Bachelor\'s degree in Accounting/Finance, or equivalent)\n• At least 3 years\' relevant accounting experience\n• Good knowledge of the financial procedures and regulations of SOS Children\'s Villages The Gambia or another internationally recognised organisation\n• Excellent mathematical, accounting and computer skills; proficiency in accounting software and Microsoft Office (Word, Excel, Outlook)\n• Strong analytical and report-writing skills; able to work under pressure and meet tight deadlines\n• Absolute honesty, integrity and confidentiality',
  perks: 'Competitive salary and benefits package; supportive team environment; opportunity to work for a well-respected NGO.',
  postedDate: '2026-11-06',
},
{
  id: 'head-of-it-megabank',
  title: 'Head of Information Technology',
  companyId: 'megabank',
  location: 'Bakau, Gambia',
  category: 'IT & Tech',
  type: 'Full-Time',
  deadline: '15 Nov 2026',
  salary: '',
  experience: 'Significant IT experience, incl. senior/managerial role',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2026/11/megabank-logo-1-100x49.jpg',
  applyLink: 'mailto:recruitment@megabankgambia.gm?subject=Application%20for%20Head%20of%20Information%20Technology',
  applyInfo: 'Email an application letter, detailed CV and copies of academic and professional certificates to recruitment@megabankgambia.gm, or deliver them to The Human Resource Manager, MegaBank Gambia Limited, 94 Kairaba Avenue. Deadline: 15 November 2026. Only shortlisted candidates will be contacted.',
  description: 'MegaBank Gambia Limited is hiring a Head of Information Technology to provide strategic leadership for the Bank\'s IT function and ensure its technology infrastructure, systems and applications are secure, reliable, resilient and aligned with business objectives. Key duties: developing and implementing the IT strategy; overseeing infrastructure, networks, systems and applications; ensuring information security and data integrity; leading technology projects, upgrades, integrations and digital transformation; maintaining IT policies and controls; IT risk management, disaster recovery and business continuity; managing core banking and other critical platforms; overseeing vendors and service-level performance; managing the IT budget; monitoring emerging technologies; leading and developing the IT team; and reporting to Management on IT performance, projects and risks.',
  requirements: '• Bachelor\'s degree in Computer Science, Information Technology, Information Systems, Computer Engineering or a related discipline\n• A relevant Master\'s degree and professional IT certifications are an added advantage\n• Significant professional IT experience, with substantial experience in a senior or managerial capacity; banking or financial services experience is a strong advantage\n• Strong knowledge of IT infrastructure, networking, databases, enterprise systems, cybersecurity and IT governance\n• Good understanding of information security, risk management, disaster recovery and business continuity\n• Strong leadership, analytical, problem-solving and decision-making abilities\n• Excellent communication, interpersonal and stakeholder-management skills; able to manage multiple technology projects in a demanding environment',
  perks: '',
  postedDate: '2026-11-02',
},
{
  id: 'chief-financial-officer-megabank',
  title: 'Chief Financial Officer (CFO)',
  companyId: 'megabank',
  location: 'Bakau, Gambia',
  category: 'Finance',
  type: 'Full-Time',
  deadline: '15 Nov 2026',
  salary: '',
  experience: 'Significant finance experience at senior management level',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2026/11/megabank-logo-1-100x49.jpg',
  applyLink: 'mailto:recruitment@megabankgambia.gm?subject=Application%20for%20Chief%20Financial%20Officer',
  applyInfo: 'Email an application letter, detailed CV and copies of academic and professional certificates to recruitment@megabankgambia.gm, or deliver them to The Human Resource Manager, MegaBank Gambia Limited, 94 Kairaba Avenue. Deadline: 15 November 2026. Only shortlisted candidates will be contacted.',
  description: 'MegaBank Gambia Limited is hiring a Chief Financial Officer to provide strategic financial leadership and oversee the Bank\'s financial management, planning, reporting and control functions. Key duties: leading the finance function; developing financial strategies aligned with corporate objectives; leading annual budgeting, forecasting and planning; overseeing accurate, timely financial and management reporting; monitoring financial performance and providing analysis; ensuring effective financial controls, accounting processes and systems; overseeing cash flow, liquidity and capital planning; ensuring compliance with accounting standards, regulations and statutory requirements; coordinating external audits; advising Management on major initiatives and investments; and leading and mentoring the Finance team.',
  requirements: '• Recognised professional accounting qualification such as ACCA, CIMA, ICAEW, CPA or equivalent\n• A relevant Master\'s degree or MBA is an added advantage\n• Significant finance/accounting experience, with substantial experience at senior management level; banking or financial services experience highly desirable\n• Strong knowledge of financial reporting, budgeting, forecasting, financial controls and risk management\n• Strong strategic, analytical and decision-making capabilities\n• Excellent leadership, communication and stakeholder-management skills\n• High standards of integrity, professionalism and sound judgement',
  perks: '',
  postedDate: '2026-11-02',
},
{
  id: 'chief-operating-officer-megabank',
  title: 'Chief Operating Officer (COO)',
  companyId: 'megabank',
  location: 'Bakau, Gambia',
  category: 'Operations',
  type: 'Full-Time',
  deadline: '15 Nov 2026',
  salary: '',
  experience: 'Significant experience at senior management level',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2026/11/megabank-logo-1-100x49.jpg',
  applyLink: 'mailto:recruitment@megabankgambia.gm?subject=Application%20for%20Chief%20Operating%20Officer',
  applyInfo: 'Email an application letter, detailed CV and copies of academic and professional certificates to recruitment@megabankgambia.gm, or deliver them to The Human Resource Manager, MegaBank Gambia Limited, 94 Kairaba Avenue. Deadline: 15 November 2026. Only shortlisted candidates will be contacted.',
  description: 'MegaBank Gambia Limited is hiring a Chief Operating Officer to provide strategic leadership and overall oversight of the Bank\'s Operations and Information Technology functions, driving operational excellence, technology-enabled transformation, process efficiency, service quality and resilience. Key duties: efficient, customer-focused delivery of banking operations; continuous improvement, process optimisation and automation; operational controls, service standards and KPIs; operational risk, business continuity and resilience; leading major transformation projects; oversight of IT governance, cybersecurity, technology risk, disaster recovery, core banking systems, upgrades and integrations; managing technology vendors; translating strategy into operational and technology plans; reporting to Management; and leading and developing teams in the COO\'s portfolio.',
  requirements: '• Bachelor\'s degree in Business Administration, Banking & Finance, Information Technology, Computer Science, Management or a related discipline\n• A relevant Master\'s degree/MBA or professional qualification is an added advantage\n• Significant professional experience, including substantial senior management experience, and strong experience in banking or financial services operations\n• Demonstrated experience in technology management, digital transformation and IT governance\n• Strong understanding of operational risk, cybersecurity, business continuity and regulatory requirements\n• Proven ability to lead large teams and manage complex transformation initiatives\n• Excellent strategic, analytical, problem-solving and decision-making skills; strong communication and stakeholder management; high integrity and sound judgement',
  perks: '',
  postedDate: '2026-11-02',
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
  id: 'network-engineer-nawec',
  title: 'Network Engineer',
  companyId: 'nawec-gambia',
  location: 'Kanifing, Gambia',
  category: 'IT & Tech',
  type: 'Full-Time',
  deadline: '18 Nov 2026',
  salary: 'Grade D of NAWEC\'s integrated pay scale',
  experience: 'Hands-on Cisco, Huawei, Cambium and FortiGate experience',
  plan: 'free',
  logo: '',
  applyLink: 'mailto:recruitment@nawec.gm?subject=Application%20for%20Network%20Engineer',
  applyInfo: 'Email a cover letter and updated CV to recruitment@nawec.gm, stating the position applied for in the subject line. Deadline: 18 November 2026. Open to Gambian nationals only. Only shortlisted candidates will be contacted.',
  description: 'NAWEC is hiring a Network Engineer to implement, configure, monitor, maintain and troubleshoot secure, reliable, high-performing network infrastructure across the organisation, covering LAN, WAN, wireless and firewall systems with particular emphasis on Cambium Networks and FortiGate. Key responsibilities: enterprise network infrastructure (routers, switches, VLANs, trunking, routing, DHCP, DNS, NAT, ACLs, VPNs, redundancy and failover); Cambium wireless (PtP/PtMP links, access points, radios, site surveys, link planning and interference troubleshooting); FortiGate security (firewall policies, IPsec/SSL VPNs, HA, firmware, backups, logs and threat monitoring); monitoring and incident response with root-cause analysis; and documentation and coordination with ISPs and vendors.',
  requirements: '• Bachelor\'s degree or equivalent in Computer Science, IT, Computer Engineering, Telecommunications or a related field\n• Strong hands-on Cisco and Huawei networking experience, including enterprise routers and Layer 2/Layer 3 switches\n• Solid command of TCP/IP, IPv4, VLANs, routing and switching, DHCP, DNS, NAT, VPNs, monitoring, troubleshooting and network security\n• Practical expertise with Cambium wireless equipment and PtP/PtMP deployments, plus FortiGate policies, VPNs, security profiles and routing\n• Ability to diagnose complex network and wireless issues independently and produce clear documentation and technical reports\n• Preferred certifications: CCNA/CCNP, Fortinet NSE, Cambium Networks, CompTIA Network+ or other networking, wireless or cybersecurity credentials',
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
  id: 'senior-project-officer-gf-malaria-crs',
  title: 'Senior Project Officer – GF Malaria',
  companyId: 'catholic-relief-services-crs',
  location: 'Fajara, Gambia',
  category: 'Project Management',
  type: 'Full-Time',
  deadline: '19 Nov 2026',
  salary: 'Grade 8',
  experience: '4+ years (project support, ideally health programming in an NGO)',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2020/07/crs-catholic-relief-services-100x67.jpg',
  applyLink: 'https://gamhubjobs.com',
  applyInfo: 'Fill out the CRS application form and submit it with a one-page cover letter and an updated CV (maximum three pages), all as one PDF, by 19 November 2026 at 5:00pm. Use "Senior Project Officer – GF Malaria" as the subject line and include your full names. Your cover letter must include CRS\'s safeguarding acknowledgement statement. Only shortlisted candidates will be contacted.',
  description: 'Catholic Relief Services (CRS) is hiring a Senior Project Officer for its Global Fund malaria grant in the Country Programming department, reporting to the Program Manager I – GF Malaria. The officer coordinates and reports on all project activities and gives technical guidance to staff and implementing partners. Duties include leading implementation of assigned activities against the work plan and donor requirements, supporting learning and accountability, liaising with local stakeholders, supervising and inspecting project sites, tracking budgets with partners, supporting capacity building, coordinating logistics and administration, keeping project documentation complete, contributing to reports, case studies and funding proposals, and identifying emerging priorities. Supervises the Project Officer and implementing partners under the grant. Travel up to 60% may be required.',
  requirements: '• Bachelor\'s degree required; degree in Public Health or Nursing; additional experience may substitute for some education\n• Minimum 4 years\' work experience in project support, ideally in health programming for an NGO\n• Preferred: partner and community engagement experience; mass and routine insecticide-treated net distribution; Seasonal Malaria Chemoprevention campaigns; staff supervision; project monitoring and data collection; MS Windows and Office\n• Analysis and problem-solving skills, relationship management skills, attention to detail and a results-oriented approach\n• Fluent written and spoken English\n• CRS prioritises citizens/permanent residents of countries where it has offices',
  perks: '',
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
  id: 'partnerships-philanthropy-manager-mrc',
  title: 'Partnerships & Philanthropy Manager',
  companyId: 'mrc-gambia',
  location: 'Fajara, Gambia',
  category: 'Fundraising & Partnerships',
  type: 'Contract',
  deadline: '13 Nov 2026',
  salary: 'Attractive salary commensurate with qualification and experience, paid in Gambian Dalasi',
  experience: 'Proven corporate and high-net-worth fundraising experience',
  plan: 'free',
  logo: 'https://gamjobs.com/wp-content/uploads/2015/01/MRCL-100x19.png',
  applyLink: 'https://www.mrc.gm',
  applyInfo: 'Apply online via www.mrc.gm (go to Careers). Deadline: 13 November 2026. Appointment is up to 29 December 2028 initially, with a 6-month probation. People currently employed by, or in the last 6 months employed by, The Gambia Government cannot apply. Only shortlisted candidates will be contacted.',
  description: 'The Africa Research Excellence Fund (AREF), a charity established in 2015 to improve health in Africa by growing a cohort of African researchers working in Africa, is looking for a Partnerships and Philanthropy Manager based at the MRC Unit The Gambia at LSHTM, Fajara. The post holder will grow income from corporate partnerships and influential donors, including high-net-worth individuals and the diaspora, through new business development and donor stewardship: identifying prospective donors and corporate partners, building lasting relationships, and supporting the management of existing donor relationships.',
  requirements: '• Master\'s degree or postgraduate certificate in international development or a business-related field (a Bachelor\'s degree with an exceptional fundraising track record may be accepted)\n• Formal training and/or a qualification in fundraising or marketing (mandatory)\n• Proven experience raising funds from companies and high-net-worth individuals in the not-for-profit sector, or similar transferable commercial experience\n• Strong interpersonal and influencing skills; experience presenting at companies and fundraising events\n• Fluent written and spoken English; commitment to AREF\'s values and mission\n• Experience in a performance- and target-driven environment; financial management and budgeting skills\n• Proficiency in Word, Excel, Outlook and PowerPoint\n• Desirable: corporate and major-donor fundraising; diaspora engagement; international development experience; fundraising development boards and giving circles',
  perks: '',
  postedDate: '2026-11-05',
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
