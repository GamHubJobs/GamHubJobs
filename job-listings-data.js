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
     applyLink  — where the "Apply Now" button sends the user: a web
                  address (https://…) for an online form, or mailto:
                  with the subject the employer asks for.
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
  id: 'project-management-support-senior-officer-unops',
  title: 'Project Management Support Senior Officer',
  companyId: 'unops-gambia',
  company: 'UNOPS',
  location: 'Banjul, Gambia',
  category: 'NGO',
  type: 'Full-Time',
  deadline: '24 Dec 2026',
  salary: '',
  experience: '2+ years with a Master\'s degree, or 4+ years with a Bachelor\'s degree',
  plan: 'free',
  logo: '',
  applyLink: 'https://careers.unops.org/careersmarketplace/JobDetail/Project-Management-Support-Senior-Officer-ICS-9/5552',
  applyInfo: 'Apply on the UNOPS careers site: choose Apply Now. You need a free UNOPS account. Deadline: 24 December 2026, before midnight Copenhagen time, which is 23:00 in The Gambia. UNOPS never asks for payment at any stage.',
  description: 'UNOPS is looking for a Project Management Support Senior Officer in Banjul for EU-ISEY, a European Union-supported project to improve senior secondary education in The Gambia, especially for girls and young people in rural areas. You will help plan and carry out project activities, follow progress against time, budget and quality, and report on results. The role also manages grants to partner organisations, supports audits, organises missions, workshops and steering committee meetings, and keeps partners informed. You report to the Senior Project Manager. This is a local specialist contract (LICA 9).',
  requirements: '• Bachelor\'s degree in Business Administration, Finance, Logistics, Project Management, International Relations or a related field with 4 years of relevant experience, or a Master\'s degree with 2 years\n• Experience in project management or a related area, with a focus on monitoring, reporting, development and coordination\n• Good command of office and collaboration tools and web-based management systems\n• Fluent English\n• Desirable: a recognised project management certificate, and experience in grant management, development or humanitarian work, or the UN system',
  perks: '',
  postedDate: '2026-12-18',
},
{
  id: 'corporate-services-manager-british-high-commission',
  title: 'Corporate Services Manager',
  companyId: 'british-high-commission-banjul',
  company: 'British High Commission Banjul',
  location: 'Banjul, Gambia',
  category: 'Administration',
  type: 'Full-Time',
  deadline: '12 Jan 2027',
  salary: 'GMD 57,307.69 per month',
  experience: 'Significant experience in budgeting, financial controls and procurement',
  plan: 'free',
  logo: '',
  applyLink: 'https://fco.tal.net/vx/appcentre-ext/brand-2/spa-1/candidate/so/pm/4/pl/1/opp/28017-28017-Corporate-Services-Manager-EO-BJL/en-GB',
  applyInfo: 'Apply only on the official British Government recruitment site: choose Apply Now. Applications sent any other way are not received. The High Commission never asks for payment. You must be legally able to live and work in The Gambia. Deadline: 12 January 2027.',
  description: 'The British High Commission in Banjul is hiring a Corporate Services Manager to lead its corporate services and run its office operations. You will manage and forecast the operating budget, oversee buildings and assets, lead procurement and major contracts, and look after human resources, day-to-day security arrangements, visits and transport. You will line manage the finance and estates officers and make sure the mission works safely, efficiently and in line with the rules of the UK Foreign, Commonwealth and Development Office (FCDO). Planned start: 8 February 2027.',
  requirements: '• Bachelor\'s degree in business administration or a related field\n• Strong financial management skills, with significant experience of budgeting, forecasting, financial controls and audit\n• Strong procurement and contract management experience\n• Experience of managing estates, facilities or large projects\n• Experience of leading a team and leading change\n• Clear written and spoken communication, and close attention to detail\n• Desirable: experience in a diplomatic mission or international organisation, and knowledge of HR policy and local employment law',
  perks: '• GMD 3,300 monthly transport allowance\n• Base salary is subject to tax and other statutory deductions\n• Permanent position, 38 hours per week\n• Access to FCDO learning and development',
  postedDate: '2026-12-15',
},
{
  id: 'press-public-relations-officer-british-high-commission',
  title: 'Press and Public Relations Officer',
  companyId: 'british-high-commission-banjul',
  company: 'British High Commission Banjul',
  location: 'Banjul, Gambia',
  category: 'Media',
  type: 'Full-Time',
  deadline: '30 Dec 2026',
  salary: 'GMD 57,307.69 per month',
  experience: '2-3 years in press, media, communications or public relations',
  plan: 'free',
  logo: '',
  applyLink: 'https://fco.tal.net/vx/appcentre-ext/brand-2/spa-1/candidate/so/pm/4/pl/1/opp/27994-27994-Press-and-Public-Relations-Officer-EO-BJL/en-GB',
  applyInfo: 'Apply only on the official British Government recruitment site: choose Apply Now. Applications sent any other way are not received. The High Commission never asks for payment. You must be legally able to live and work in The Gambia. Deadline: 30 December 2026.',
  description: 'The British High Commission in Banjul is hiring a Press and Public Relations Officer to lead its communications, media work and public diplomacy in The Gambia. You will plan campaigns, work with journalists, write press releases and speeches, advise senior officials on the media, and run the High Commission\'s website and social media. You will also support official visits and events, and promote the Chevening scholarship programme to universities and possible applicants. Planned start: 1 February 2027.',
  requirements: '• Degree in Communications, Journalism, Public Relations, Media Studies, Marketing, International Relations or a related field, or equal professional experience\n• At least 2-3 years\' experience in press, media, communications, public relations or public affairs\n• Excellent written and spoken English\n• Experience of writing press releases, speeches and media statements\n• Experience of managing websites and social media accounts\n• Good photography, video and content skills\n• Experience in media monitoring and reporting\n• Desirable: knowledge of the Gambian media, graphic design skills, and experience in a diplomatic mission, NGO or government',
  perks: '• GMD 3,300 monthly transport allowance\n• Base salary is subject to tax and other statutory deductions\n• Permanent position, 38 hours per week\n• Access to FCDO learning and development',
  postedDate: '2026-12-14',
},
{
  id: 'accountant-national-population-secretariat',
  title: 'Accountant',
  companyId: 'national-population-secretariat',
  company: 'National Population Secretariat',
  location: 'Banjul, Gambia',
  category: 'Finance',
  type: 'Full-Time',
  deadline: '08 Jan 2027',
  salary: '',
  experience: '5+ years in accounting, ideally in the public sector',
  plan: 'free',
  logo: '',
  applyLink: 'mailto:info@nps.gov.gm?subject=Application%20for%20Accountant&cc=fmendy@nps.gov.gm',
  applyInfo: 'Email your application letter, detailed CV and copies of your academic and professional certificates, including proof of age and nationality, to info@nps.gov.gm with a copy to fmendy@nps.gov.gm. Address it to the Director General, National Population Secretariat, No. 4 OAU Boulevard, Banjul. Deadline: Friday, 8 January 2027. Late or incomplete applications will not be considered.',
  description: 'The National Population Secretariat, under the Office of the Vice President, invites applications from qualified Gambians for the position of Accountant. You will prepare daily, monthly and annual financial statements, help prepare and follow the Secretariat\'s budgets, keep accurate accounts and reconcile bank accounts, manage payables and receivables, oversee tax matters, and answer questions from the Auditor-General\'s office and external auditors.',
  requirements: '• Gambian nationality\n• Bachelor\'s degree in Accounting, Finance or a similar field\n• 5 years\' relevant accounting experience, ideally in the public sector\n• Proficiency in the IFMIS accounting software\n• Understanding of the International Public Sector Accounting Standards (IPSAS)\n• Strong technical accounting, spreadsheet, data analysis and communication skills\n• Advanced Microsoft Excel is an advantage',
  perks: '',
  postedDate: '2026-12-18',
},
{
  id: 'accounts-clerk-national-population-secretariat',
  title: 'Accounts Clerk',
  companyId: 'national-population-secretariat',
  company: 'National Population Secretariat',
  location: 'Banjul, Gambia',
  category: 'Finance',
  type: 'Full-Time',
  deadline: '08 Jan 2027',
  salary: '',
  experience: 'No minimum stated',
  plan: 'free',
  logo: '',
  applyLink: 'mailto:info@nps.gov.gm?subject=Application%20for%20Accounts%20Clerk&cc=fmendy@nps.gov.gm',
  applyInfo: 'Email your application letter, detailed CV and copies of your academic and professional certificates, including proof of age and nationality, to info@nps.gov.gm with a copy to fmendy@nps.gov.gm. Address it to the Director General, National Population Secretariat, No. 4 OAU Boulevard, Banjul. Deadline: Friday, 8 January 2027. Late or incomplete applications will not be considered.',
  description: 'The National Population Secretariat, under the Office of the Vice President, invites applications from qualified Gambians for the position of Accounts Clerk. You will give basic accounting support, process payments for goods, services and projects, prepare monthly salary inputs and third-party payments, allocate funds in IFMIS to approved budget lines, and keep accurate records of payments and receipts.',
  requirements: '• Gambian nationality\n• WASSCE with 5 credits, or AAT or CAT level one; a BSc in Accountancy is preferred\n• Technical accounting knowledge, and spreadsheet and data analysis skills\n• Clear communication\n• Knowledge of IFMIS and Microsoft Excel is an advantage',
  perks: '',
  postedDate: '2026-12-18',
},
{
  id: 'account-supervisor-wave',
  title: 'Account Supervisor (Merchants)',
  companyId: 'wave-mobile-money-gambia',
  company: 'Wave',
  location: 'Banjul, Gambia',
  category: 'Sales & Marketing',
  type: 'Full-Time',
  deadline: '07 Jan 2027',
  salary: '',
  experience: '2+ years in a client-facing or corporate sales role',
  plan: 'free',
  logo: '',
  applyLink: 'https://www.wave.com/en/careers/job/6270587004/',
  applyInfo: 'Apply on Wave\'s careers site: choose Apply Now and send your CV there. You must have the right to work in The Gambia. Advertised until 7 January 2027; Wave may close it earlier.',
  description: 'Wave, the mobile money company, is looking for an Account Supervisor for its payments team in The Gambia. You will bring new business customers onto Wave, train them, set up their QR codes and devices, visit them in the field, answer their technical questions, and pass on their feedback so that the service stays good.',
  requirements: '• University degree or equivalent in sales, marketing or a similar field\n• 2+ years of experience in a client-facing or corporate sales role\n• Fluent English and local languages\n• Excellent spoken and written communication\n• Comfortable with computers, Android phones and Google tools\n• Right to work in The Gambia',
  perks: '• Permanent position with a competitive salary\n• Health insurance for you and your dependants\n• 26 weeks of parental leave for mothers and 4 weeks for fathers, and subsidised childcare\n• Airtime and free food at the office',
  postedDate: '2026-12-07',
},
{
  id: 'support-recruiter-wave',
  title: 'Support Recruiter',
  companyId: 'wave-mobile-money-gambia',
  company: 'Wave',
  location: 'Banjul, Gambia',
  category: 'HR',
  type: 'Full-Time',
  deadline: '07 Jan 2027',
  salary: '',
  experience: 'HR background is an advantage',
  plan: 'free',
  logo: '',
  applyLink: 'https://www.wave.com/en/careers/job/6275239004?gh_jid=6275239004',
  applyInfo: 'Apply on Wave\'s careers site: choose Apply Now and send your CV there. You must have the right to work in The Gambia. Advertised until 7 January 2027; Wave may close it earlier.',
  description: 'Wave, the mobile money company, is looking for a Support Recruiter in The Gambia to hire large numbers of people for its customer support team. You will find, screen and interview candidates, organise recruitment days and medical checks, welcome new staff, and work with other departments so that hiring runs smoothly.',
  requirements: '• Degree in HR, Business Administration, Communication or a related field\n• Fluent English and local languages\n• HR background and experience of the whole recruitment process is an advantage\n• Very organised, with close attention to detail\n• Clear and frequent communicator who likes meeting people\n• Right to work in The Gambia',
  perks: '• Permanent position with a competitive salary\n• Health insurance for you and your dependants\n• 26 weeks of parental leave for mothers and 4 weeks for fathers, and subsidised childcare\n• Airtime and free food at the office',
  postedDate: '2026-12-07',
},
{
  id: 'chief-operating-officer-water-nawec',
  title: 'Chief Operating Officer (COO) – Water',
  companyId: 'nawec-gambia',
  company: 'National Water and Electricity Company (NAWEC)',
  location: 'Westfield, Gambia',
  category: 'Operations',
  type: 'Full-Time',
  deadline: '11 Jan 2027',
  salary: '',
  experience: '10+ years in the utility sector, including 5+ years in senior leadership',
  plan: 'free',
  logo: '',
  applyLink: 'mailto:recruitmentgd@nawec.gm?subject=Application%20%E2%80%93%20Chief%20Operating%20Officer%20(COO)%20%E2%80%93%20Water',
  applyInfo: 'Email your application letter, detailed CV and copies of your academic and professional certificates, including proof of age and nationality, to recruitmentgd@nawec.gm. Use the subject line "Application – Chief Operating Officer (COO) – Water". The full job description is on www.nawec.gm. Deadline: 11 January 2027. Late or incomplete applications will not be considered.',
  description: 'NAWEC is looking for a Chief Operating Officer – Water to join its executive team. Reporting to the Managing Director, you will lead the Water and Sewerage business: water production, treatment and distribution, wastewater and sewerage, reducing water losses, commercial services, regulatory compliance and financial sustainability, so that people across The Gambia have safe, reliable and affordable water.',
  requirements: '• Master\'s degree in Civil, Water Resources, Environmental or Water and Sanitation Engineering, Engineering Management, Public Utility Management or a related field\n• At least 10 years of increasing responsibility in the utility sector\n• At least 5 years in a senior executive or strategic leadership role\n• The employer asks for applicants not older than 54 on the closing date\n• An advantage: professional engineering registration, or certificates in project, asset or utility management',
  perks: '',
  postedDate: '2026-12-11',
},
{
  id: 'vice-chancellor-uset',
  title: 'Vice-Chancellor',
  companyId: 'uset-gambia',
  company: 'University of Applied Science, Engineering and Technology (USET)',
  location: 'Brikama, Gambia',
  category: 'Education',
  type: 'Full-Time',
  deadline: '22 Jan 2027',
  salary: '',
  experience: '12+ years in higher education, as a Full Professor',
  plan: 'free',
  logo: '',
  applyLink: 'mailto:registrar@uset.edu.gm?subject=Application%20for%20Vice-Chancellor',
  applyInfo: 'Send your application by email to the Chairperson of the Governing Council at the address given in the official notice on uset.edu.gm/job-vacancy, with a copy to the Registrar, registrar@uset.edu.gm. Include an application letter, a detailed CV with three referees, certified copies of your qualifications, and a statement of up to 1,200 words on your vision for the University. Deadline: Friday, 22 January 2027.',
  description: 'The Governing Council of The Gambia University of Applied Science, Engineering and Technology (USET) invites applications for the position of Vice-Chancellor, the University\'s chief executive and academic head. You will lead its strategy, teaching, research and innovation, finances, staff, digital development and partnerships with industry and government, and report to the Governing Council. The appointment is full-time for five years and can be renewed once.',
  requirements: '• PhD from a recognised university, preferably in Engineering, Physical or Natural Sciences, Technology or a related field\n• Full Professor with at least 12 years of increasing responsibility in higher education\n• Outstanding record of research and publications\n• Successful senior academic leadership, such as Dean, Director or Deputy Vice-Chancellor\n• Proven ability to raise funds, win grants and build partnerships\n• Experience in strategic planning, quality assurance and managing change\n• The employer asks for applicants not older than 65 when they take office',
  perks: 'The University describes the salary and conditions as competitive.',
  postedDate: '2026-12-08',
},
{
  id: 'trade-specialist-coordinator-shelter-for-life',
  title: 'Trade Specialist Coordinator',
  companyId: 'shelter-for-life-international',
  company: 'Shelter For Life International (SFL)',
  location: 'Sukuta, Gambia',
  category: 'NGO',
  type: 'Full-Time',
  deadline: '31 Dec 2026',
  salary: '',
  experience: '3+ years in trade',
  plan: 'free',
  logo: '',
  applyLink: 'https://www.careers-page.com/sflinternational/job/93R45WRY',
  applyInfo: 'Apply on the Shelter For Life careers page: choose Apply Now and send your CV and a short cover letter there. Applications sent by email will not be considered. Deadline: 31 December 2026.',
  description: 'Shelter For Life International is looking for a Trade Specialist Coordinator for CROP-H, a horticulture project in The Gambia funded by the United States Department of Agriculture. You will connect growers and processors of fruit and vegetables with buyers at home, in the region and in the USA, organise business meetings and trade workshops, work with government agencies on simpler trade and food safety rules, supervise the Trade Promotion and SPS Quality Officer, and prepare work plans and reports. You report to the Chief of Party and visit project sites regularly.',
  requirements: '• Master\'s degree in trade, business, policy, economics, agribusiness or a relevant field\n• At least 3 years\' experience in trade, including solving barriers to trade\n• Experience with simpler and better export procedures for farm products, preferably fruit and vegetables\n• Strong project management, communication and writing skills\n• An advantage: knowledge of food safety and plant health rules, monitoring and evaluation, and work with farmer groups or agribusinesses',
  perks: '',
  postedDate: '2026-12-18',
},
{
  id: 'technical-field-supervisor-sesco',
  title: 'Technical Field Supervisor',
  companyId: 'sesco-gambia',
  company: 'Sustainable Energy Services Company (SESco) Ltd',
  location: 'Bakau, Gambia',
  category: 'Engineering',
  type: 'Full-Time',
  deadline: '31 Dec 2026',
  salary: '',
  experience: '5+ years in electrical installations, renewable energy or field supervision',
  plan: 'free',
  logo: '',
  applyLink: 'mailto:mchoi@sesco.gm?subject=Expression%20of%20Interest%20-%20Technical%20Field%20Supervisor&cc=lconteh@sesco.gm',
  applyInfo: 'Email an expression of interest, with your cover letter and CV as one PDF file, to the General Manager at mchoi@sesco.gm with a copy to lconteh@sesco.gm. Paper applications are not accepted. Deadline: Thursday, 31 December 2026 at 16:00 GMT. Female candidates are encouraged to apply.',
  description: 'SESco provides solar power to public schools and health facilities across The Gambia. It is looking for a permanent Technical Field Supervisor to supervise installation, maintenance and repair of solar, battery and electrical systems. You will inspect sites, check contractors\' work and safety, keep records of equipment and faults, support testing and handover, train junior technicians, and report to the Technical Manager. The job involves a lot of travel, also to remote areas.',
  requirements: '• Bachelor\'s degree or Higher National Diploma (HND) in Electrical/Electronic, Renewable Energy or Electromechanical Engineering or a related field\n• At least 5 years of relevant professional experience\n• Practical experience with solar PV, batteries, inverters and electrical distribution\n• Experience in supervising contractors, quality checks and technical inspections\n• Able to read electrical drawings and technical specifications\n• Valid driving licence and willingness to travel throughout The Gambia\n• Experience with donor-funded projects is an advantage',
  perks: '',
  postedDate: '2026-12-10',
},
{
  id: 'electrical-technician-hg-gambia',
  title: 'Electrical Technician',
  companyId: 'hg-gambia-limited',
  company: 'HG Gambia Limited',
  location: 'Bijilo, Gambia',
  category: 'Engineering',
  type: 'Full-Time',
  deadline: '28 Dec 2026',
  salary: '',
  experience: '2+ years',
  plan: 'free',
  logo: '',
  applyLink: 'mailto:hggambialtd@hotmail.co.uk?subject=Application%20for%20Electrical%20Technician',
  applyInfo: 'Email your application to hggambialtd@hotmail.co.uk or firesafety7@gmail.com, or post it to P.O. Box 4660, Bakau. Tel: 3833161 / 2252268. Deadline: 28 December 2026.',
  description: 'HG Gambia Limited provides electrical services for homes and businesses. It is looking for an Electrical Technician to carry out electrical repairs, lighting installations, panel upgrades, fire alarm wiring and emergency electrical work with little supervision.',
  requirements: '• Proven knowledge of electrical systems and installations\n• At least 2 years of experience\n• Good at electrical repairs, lighting and panel upgrades\n• Able to wire fire alarm systems\n• Good communication in English\n• Honest, reliable and able to work with little supervision\n• The employer asks for applicants aged 25 or older\n• CCTV and solar installation skills are an advantage',
  perks: '',
  postedDate: '2026-12-18',
},
{
  id: 'mechanical-electrical-technician-yaxare',
  title: 'Mechanical / Electrical Technician',
  companyId: 'yaxare-company-ltd',
  company: 'Yaxare Company Ltd',
  location: 'Bakau New Town, Gambia',
  category: 'Engineering',
  type: 'Full-Time',
  deadline: '28 Dec 2026',
  salary: 'Negotiable',
  experience: 'Experienced technicians and engineering graduates',
  plan: 'free',
  logo: '',
  applyLink: 'mailto:info@yaxare.com?subject=Technician%20Application',
  applyInfo: 'Email your CV to info@yaxare.com with the subject line "Technician Application". Deadline: 28 December 2026.',
  description: 'Yaxare makes and distributes herbal tea and is growing. It is looking for a practical, motivated technician to maintain and repair its production machines, keep the factory running well, help install new equipment, and find ways to improve efficiency and quality. Engineering graduates who want to build a career are welcome to apply.',
  requirements: '• Background in mechanical or electrical engineering or a related technical field\n• Strong practical and technical problem-solving skills\n• Able to work independently and take responsibility\n• Well organised, with attention to detail\n• Practical experience is an advantage',
  perks: '',
  postedDate: '2026-12-07',
},
{
  id: 'branch-manager-bayba',
  title: 'Branch Manager',
  companyId: 'bayba-financial-services',
  company: 'Bayba Financial Services',
  location: 'Kairaba Avenue, Gambia',
  category: 'Finance',
  type: 'Full-Time',
  deadline: '28 Dec 2026',
  salary: '',
  experience: '5+ years in banking or microfinance, including 2+ years as a supervisor',
  plan: 'free',
  logo: '',
  applyLink: 'mailto:info@baybafs.gm?subject=Application%20for%20Branch%20Manager',
  applyInfo: 'Email your CV and application to info@baybafs.gm, or address them to the Managing Director, Bayba Financial Services, Westfield. Deadline: 28 December 2026.',
  description: 'Bayba Financial Services is looking for a Branch Manager to lead one of its branches. You will manage staff and daily operations, grow loans and savings, look after the quality of the loan portfolio and loan recovery, keep to the budget, and make sure the branch follows internal rules and Central Bank of The Gambia regulations. The branch serves many women, young people and small businesses. You report to the Head of Operations.',
  requirements: '• Bachelor\'s degree in Banking and Finance, Accounting, Business Administration, Economics, Management or a related field\n• At least 5 years\' experience in banking, microfinance or financial services\n• At least 2 years\' experience as a supervisor or manager\n• Experience in loan management, credit administration, savings and loan recovery\n• Understanding of microfinance and group lending\n• Knowledge of financial regulations, anti-money-laundering rules and internal controls\n• Strong leadership, communication and analytical skills',
  perks: '',
  postedDate: '2026-12-17',
},
{
  id: 'it-manager-bayba',
  title: 'IT Manager',
  companyId: 'bayba-financial-services',
  company: 'Bayba Financial Services',
  location: 'Westfield, Gambia',
  category: 'IT & Tech',
  type: 'Full-Time',
  deadline: '30 Dec 2026',
  salary: '',
  experience: '5+ years in IT, including 2+ years as a supervisor or manager',
  plan: 'free',
  logo: '',
  applyLink: 'mailto:info@baybafs.gm?subject=Application%20for%20IT%20Manager',
  applyInfo: 'Send your CV, cover letter and supporting documents, addressed to the Managing Director, to info@baybafs.gm, or hand them in to HR at the Bayba office, Westfield roundabout, opposite the Youth Monument. Deadline: 30 December 2026.',
  description: 'Bayba Financial Services is looking for an IT Manager at its Westfield head office. You will plan and run the company\'s IT: hardware, software, networks, servers, backups, cloud services and information security. You will also manage the IT budget and suppliers, lead IT projects, and supervise the IT team that supports staff. You report to the Head of Operations.',
  requirements: '• Bachelor\'s degree in Information Technology, Computer Science or a related field; a Master\'s degree is an advantage\n• At least 5 years\' relevant IT experience, with at least 2 years as a supervisor or manager\n• Strong knowledge of networks, systems administration, databases and cybersecurity\n• Experience with business applications and IT projects\n• Strong leadership, problem-solving and communication skills\n• High level of integrity and confidentiality',
  perks: '',
  postedDate: '2026-12-08',
},
{
  id: 'senior-audit-officer-bayba',
  title: 'Senior Audit Officer',
  companyId: 'bayba-financial-services',
  company: 'Bayba Financial Services',
  location: 'Kairaba Avenue, Gambia',
  category: 'Finance',
  type: 'Full-Time',
  deadline: '30 Dec 2026',
  salary: '',
  experience: '5+ years in auditing, preferably in financial services',
  plan: 'free',
  logo: '',
  applyLink: 'mailto:info@baybafs.gm?subject=Senior%20Audit%20Officer%20Application',
  applyInfo: 'Send your CV, cover letter and relevant certificates to info@baybafs.gm with the subject line "Senior Audit Officer Application", or hand them in at the Bayba head office, Westfield. Deadline: 30 December 2026.',
  description: 'Bayba Financial Services is looking for a Senior Audit Officer for its internal audit team. You will lead audits of controls, operations and compliance, find risks and recommend improvements, write clear reports, follow up with management, and guide junior audit staff. You report to the Head of Internal Audit.',
  requirements: '• Bachelor\'s degree in Accounting, Finance or a related field; part-qualified ACCA candidates are also encouraged to apply\n• At least 5 years\' experience in auditing, preferably in financial services\n• Strong understanding of auditing standards, risk management and controls\n• Good command of audit software and Microsoft Office\n• Excellent analysis, writing and speaking skills\n• Integrity and confidentiality',
  perks: '• Competitive salary based on experience and qualifications\n• Professional development and career opportunities\n• Benefits package',
  postedDate: '2026-12-08',
},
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
