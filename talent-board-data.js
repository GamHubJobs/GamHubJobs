/* ============================================================
   TALENT BOARD — SAMPLE PROFILES DATA
   talent-board-data.js

   Pure content, no logic. Every profile shown on the Talent
   Board (until real submissions arrive via Supabase) lives in
   this one array — to add, edit, or remove a profile, just edit
   TB_SAMPLE_PROFILES below; talent-board.js never needs to change.

   ── PROFILE PHOTO (optional) ──
   image: 'https://…/photo.jpg'                   → profile photo shown on the
          'assets/avatars/amie.jpg'                 card and profile page. Accepts a
          '/assets/avatars/amie.jpg'                full URL (https://, //cdn, data:) OR
          './amie.png'                              a local path (resolved against the
                                                    site's asset base, so it works under
                                                    a subdirectory too). Leave '' / omit
                                                    to use assets/avatars/{id}.jpg|png|
                                                    webp, then the initials fallback.

   ── OPTIONAL STRUCTURED FIELDS (Talent Profile section tabs) ──
   Every field below is optional. A profile with none of them still
   renders exactly as before — these only add extra tabs when present.

   workHistory: [
     { role, company, period, description,           // logo (optional): local
       achievements: [string], logo }                 asset path ('/assets/
   ]                                              → "Experience" tab          logos/…') or external
                                                                               URL ('https://…') — both
                                                                               render the same way; a
                                                                               clean icon fallback is
                                                                               shown when empty/missing.

   educationHistory: [
     { degree, institution, year, type, logo }      // type: 'degree' | 'certification' | ...
   ]                                              → replaces the flat        // logo (optional): local
                                                     `education` string        asset path ('/assets/
                                                     in the "Education" tab    logos/…') or external
                                                     (falls back to it         URL ('https://…') — both
                                                     automatically if absent)  render the same way; a
                                                                               clean icon fallback is
                                                                               shown when empty/missing.

   skillsCategories: { technical: [], professional: [], industry: [] }
                                                   → categorizes the
                                                     "Skills" tab (falls
                                                     back to the flat
                                                     `skills` string)

   portfolio: {                                   → native "Portfolio"
     featured: { title, category, description,      tab — admin-curated
       role, technologies: [], image, images: [],    work samples, GitHub-
       liveUrl, githubUrl, caseStudyUrl },           managed (see README /
     projects: [ { ...same shape... } ]              spec §12-26). Supports
   }                                                  any profession, not
                                                       just developers.
   ============================================================ */

const TB_SAMPLE_PROFILES = [
  {
    id: 'sample-1',
    name: 'Fatou Jallow',
    image: '',
    title: 'Senior Marketing Manager',
    category: 'Marketing',
    experience: '5–10 years',
    location: 'Banjul',
    availability: 'Open to Offers',
    summary: 'Results-driven marketing professional with 7 years across banking and FMCG sectors in The Gambia. Specialising in digital campaigns, brand strategy, and team leadership. Led campaigns that grew social reach by 40% and drove measurable sales uplift.',
    skills: 'Digital Marketing, Brand Strategy, Google Ads, Meta Ads, Team Leadership, Analytics',
    skillsCategories: {
      technical: ['Google Ads', 'Meta Ads Manager', 'Google Analytics', 'Mailchimp'],
      professional: ['Team Leadership', 'Budget Management', 'Stakeholder Communication'],
      industry: ['Banking & Financial Services', 'FMCG', 'Retail'],
    },
    education: 'BSc Business Administration — University of The Gambia, 2016',
    educationHistory: [
      { degree: 'BSc Business Administration', institution: 'University of The Gambia', year: '2016', type: 'degree', logo: 'https://www.utg.edu.gm/wp-content/uploads/2022/11/unnamed.jpg' },
      { degree: 'Google Ads Certification', institution: 'Google Skillshop', year: '2022', type: 'certification', logo: 'https://yt3.googleusercontent.com/bAseQlKvNmjdLQrvYWm_q3QDp8C8YKyYI-nYJewgOkPi0JU1_3X9oFgjrEdzkOlXzLGFxFbnsw=s900-c-k-c0x00ffffff-no-rj' },
    ],
    workHistory: [
      {
        role: 'Senior Marketing Manager', company: 'Trust Bank Gambia', period: '2021 – Present',
        description: 'Own digital strategy and brand campaigns across all consumer banking products.',
        achievements: ['Grew social reach 40% year-on-year', 'Launched the bank\'s first mobile-first campaign, driving a 15% uptick in app sign-ups'],
        logo: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcS6XUWIcsQqG0JuToUia7kdKstqdJJZn_109vTXm_VFlyug0vedJ0HNMsA&s=10',
      },
      {
        role: 'Marketing Officer', company: 'Julbrew (Banjul Breweries)', period: '2018 – 2021',
        description: 'Ran regional FMCG activation campaigns and managed distributor relationships.',
        achievements: ['Coordinated 12 on-ground activation events across the Greater Banjul Area'],
        logo: 'https://beertasting.app/storage/media/fa5a39fa0a95a7d9e2e0489cc5f1f990/conversions/hsfyvqmrjkz8hsukawzi-optimized.jpg',
      },
    ],
    email: 'fatou.jallow@example.gm',
    phone: '+220 7XX XXXX',
    link: 'https://linkedin.com/in/fatoujallow',
    cv_link: '',
    portfolio: {
      featured: {
        title: 'Trust Bank "Bank From Home" Campaign',
        image: '/assets/portfolio/sample-1/trust-bank-campaign.jpg',
        category: 'Marketing Campaign',
        description: 'Led strategy, creative direction, and paid media for a mobile-banking adoption campaign across social and radio.',
        role: 'Campaign Lead',
        technologies: ['Meta Ads', 'Google Ads', 'Radio', 'Influencer Partnerships'],
        caseStudyUrl: '',
      },
      projects: [
        {
          title: 'Julbrew Ramadan Activation',
          image: '/assets/portfolio/sample-1/julbrew-ramadan.jpg',
          category: 'Brand Campaign',
          description: 'Regional on-ground activation and social push across the Greater Banjul Area during Ramadan.',
          role: 'Marketing Officer',
          technologies: ['Event Activation', 'Meta Ads'],
        },
        {
          title: 'Q1 Social Growth Report',
          image: '/assets/portfolio/sample-1/q1-social-growth.jpg',
          category: 'Case Study',
          description: 'Quarterly breakdown of the campaign strategy behind a 40% social reach increase.',
          role: 'Campaign Lead',
          technologies: ['Analytics', 'Reporting'],
        },
      ],
    },
    job_type: 'Full-Time',
    salary: 'GMD 35,000+',
    plan: 'free',
    featured: false,
    approved: true,
    submitted_at: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
  {
    id: 'omar-ceesay',
    name: 'Omar Ceesay',
    image: '',
    title: 'Full-Stack Developer',
    category: 'IT & Tech',
    experience: '3–5 years',
    location: 'Serrekunda',
    availability: 'Immediately',
    summary: 'Full-stack developer with strong experience in React, Node.js, and Supabase. Built and deployed multiple production apps for Gambian businesses. Passionate about solving real-world problems with clean, maintainable code.',
    skills: 'React, Node.js, JavaScript, Supabase, PostgreSQL, REST APIs, Git',
    skillsCategories: {
      technical: ['React', 'Node.js', 'JavaScript', 'Supabase', 'PostgreSQL', 'REST APIs', 'Git'],
      professional: ['Code Review', 'Agile/Scrum', 'Technical Documentation'],
      industry: ['E-commerce', 'Fintech'],
    },
    education: 'BSc Computer Science — University of The Gambia, 2020',
    educationHistory: [
      { degree: 'BSc Computer Science', institution: 'University of The Gambia', year: '2020', type: 'degree' , logo: 'https://www.utg.edu.gm/wp-content/uploads/2022/11/unnamed.jpg' },
    ],
    workHistory: [
      {
        role: 'Full-Stack Developer', company: 'Freelance', period: '2021 – Present',
        description: 'Design, build, and deploy web applications end-to-end for Gambian SMEs and startups.',
        achievements: ['Shipped and maintain 6 production apps', 'Cut a client\'s payroll processing time from two days to under an hour'],
        
      },
      {
        role: 'Junior Developer', company: 'GamTech Solutions', period: '2020 – 2021',
        description: 'Built internal tooling and maintained a Laravel/React inventory system.',
        logo: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTadmG_Hfa0V5x56SyAfUkJnNQCV9zadqpzEPy7pDJHSAY4YV_oo0CQ60th&s=10',
      },
    ],
    email: 'omar.ceesay@example.gm',
    phone: '',
    link: 'https://github.com/omarceesay',
    cv_link: '',
    portfolio: {
      featured: {
        title: 'Gambia Market Connect',
        image: '/assets/portfolio/sample-2/gambia-market-connect.jpg',
        category: 'Web Development',
        description: 'Full-stack marketplace app connecting local farmers to buyers — React front end, Supabase backend, real-time order tracking.',
        role: 'Frontend & Backend Developer',
        technologies: ['React', 'Supabase', 'PostgreSQL', 'Tailwind CSS'],
        githubUrl: 'https://github.com/omarceesay/market-connect',
      },
      projects: [
        {
          title: 'Payroll Automation Tool',
          image: '/assets/portfolio/sample-2/payroll-automation.jpg',
          category: 'Web Development',
          description: 'Internal Node.js tool built for a Serrekunda SME that cut monthly payroll processing time from two days to under an hour.',
          role: 'Full-Stack Developer',
          technologies: ['Node.js', 'Express', 'MySQL'],
        },
        {
          title: 'GamHub Jobs',
          image: '/assets/portfolio/sample-2/gamhub-jobs.jpg',
          category: 'Web Development',
          description: 'Contributed frontend features and bug fixes to a Gambia-focused job marketplace platform.',
          role: 'Contributing Developer',
          technologies: ['HTML', 'CSS', 'JavaScript', 'Supabase'],
          liveUrl: 'https://www.gamhubjobs.com/',
        },
      ],
    },
    job_type: 'Full-Time',
    salary: 'GMD 30,000 – 45,000',
    plan: 'free',
    featured: false,
    approved: true,
    submitted_at: new Date(Date.now() - 86400000 * 1).toISOString(),
  },
  {
    id: 'sample-3',
    name: 'Mariama Sanneh',
    image: '',
    title: 'Finance Officer',
    category: 'Finance',
    experience: '3–5 years',
    location: 'Kairaba Avenue',
    availability: '2 Weeks',
    summary: 'Qualified accountant with ACCA Part 2 and 4 years of experience in financial reporting, budgeting, and compliance within the NGO and banking sectors. Highly detail-oriented with strong Excel and Sage proficiency.',
    skills: 'ACCA, Financial Reporting, Budgeting, Sage, Microsoft Excel, Tax Compliance',
    skillsCategories: {
      technical: ['Sage Accounting', 'Microsoft Excel (Advanced)', 'QuickBooks'],
      professional: ['Financial Reporting', 'Budgeting & Forecasting', 'Audit Support'],
      industry: ['NGO / Development', 'Banking', 'Tax Compliance'],
    },
    education: 'ACCA Part 2 · BSc Accounting — Gambia College, 2018',
    educationHistory: [
      { degree: 'BSc Accounting', institution: 'Gambia College', year: '2018', type: 'degree' , logo: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSWAFVMPVcM43eTEKdwXOZlNI2uNLFbxr1dbILjlztS2L_MCNMJoSP1-00&s=10'},
      { degree: 'ACCA — Part 2', institution: 'Association of Chartered Certified Accountants', year: 'In progress', type: 'certification' , logo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f0/ACCA_logo.svg/1280px-ACCA_logo.svg.png?utm_source=en.wikipedia.org&utm_campaign=index&utm_content=thumbnail' },
    ],
    workHistory: [
      {
        role: 'Finance Officer', company: 'ActionAid The Gambia', period: '2020 – Present',
        description: 'Manage monthly financial reporting and donor budget compliance for a portfolio of development programmes.',
        achievements: ['Reduced month-end close time from 10 days to 5', 'Passed two consecutive donor audits with zero major findings'],
        logo: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSLgqS5SQgTQcIc8Q6bLC9kiK4kQVdWkfY4VN3WsysAFqdB5DfKnTd8hgY&s=10',
        
      },
      {
        role: 'Accounts Assistant', company: 'Standard Chartered Bank Gambia', period: '2018 – 2020',
        description: 'Supported branch-level reconciliation and regulatory reporting.',
        logo: 'https://upload.wikimedia.org/wikipedia/de/5/51/Standard_Chartered_Bank_logo.svg?utm_source=de.wikipedia.org&utm_campaign=index&utm_content=original',
      },
    ],
    email: 'mariama.sanneh@example.gm',
    phone: '+220 6XX XXXX',
    link: '',
    cv_link: '',
    portfolio: {
      featured: {
        title: 'Donor Budget Compliance Framework',
        image: '/assets/portfolio/sample-3/donor-budget-framework.jpg',
        category: 'Financial Analysis',
        description: 'Built a standardised monthly reporting template used across three donor-funded programmes, cutting reconciliation errors and audit prep time.',
        role: 'Finance Officer',
        technologies: ['Sage', 'Excel', 'Donor Reporting Standards'],
      },
      projects: [
        {
          title: 'Annual Budget Variance Report — FY2023',
          image: '/assets/portfolio/sample-3/budget-variance-fy2023.jpg',
          category: 'Financial Report',
          description: 'End-of-year variance analysis presented to the country programme board.',
          role: 'Finance Officer',
          technologies: ['Excel', 'Financial Modelling'],
        },
      ],
    },
    job_type: 'Full-Time',
    salary: 'GMD 28,000 – 38,000',
    plan: 'free',
    featured: false,
    approved: true,
    submitted_at: new Date(Date.now() - 86400000 * 3).toISOString(),
  },
  {
    id: 'sample-4',
    name: 'Lamin Touray',
    image: '',
    title: 'UI/UX Designer',
    category: 'Design',
    experience: '1–3 years',
    location: 'Fajara',
    availability: 'Immediately',
    summary: 'Creative UI/UX designer with a portfolio spanning mobile apps, dashboards, and brand identities for Gambian startups. Proficient in Figma and Adobe XD with a strong eye for detail and user-centred design principles.',
    skills: 'Figma, Adobe XD, Illustrator, Photoshop, Prototyping, User Research',
    skillsCategories: {
      technical: ['Figma', 'Adobe XD', 'Illustrator', 'Photoshop'],
      professional: ['Prototyping', 'User Research', 'Client Presentations'],
      industry: ['Fintech', 'Hospitality', 'FMCG'],
    },
    education: 'HND Graphic Design — Management Development Institute, 2021',
    educationHistory: [
      { degree: 'HND Graphic Design', institution: 'Management Development Institute', year: '2021', type: 'degree', logo: 'https://www.developmentaid.org/files/organizationLogos/management-development-institute-mdi-303789.jpg' },
    ],
    workHistory: [
      {
        role: 'UI/UX Designer', company: 'Freelance', period: '2021 – Present',
        description: 'Design brand identities, mobile app UX, and marketing sites for Gambian startups and SMEs.',
      },
    ],
    email: 'lamin.touray@example.gm',
    phone: '',
    link: 'https://behance.net/lamintouray',
    cv_link: '',
    portfolio: {
      featured: {
        title: 'QMoney Mobile App — UX Redesign',
        image: '/assets/portfolio/sample-4/qmoney-redesign.jpg',
        category: 'UI/UX Design',
        description: 'End-to-end UX overhaul of a mobile money app, focused on simplifying transfers for first-time smartphone users.',
        role: 'UI/UX Designer',
        technologies: ['Figma', 'Prototyping', 'User Research'],
        caseStudyUrl: 'https://behance.net/lamintouray/qmoney-redesign',
      },
      projects: [
        {
          title: 'Ndebaan Foods — Brand Identity',
          image: '/assets/portfolio/sample-4/ndebaan-foods.jpg',
          category: 'Branding',
          description: 'Full brand identity and packaging design for a Gambian food startup — logo, colour system, and retail packaging.',
          role: 'Brand Designer',
          technologies: ['Illustrator', 'Photoshop'],
          caseStudyUrl: 'https://behance.net/lamintouray/ndebaan-foods',
        },
        {
          title: 'Kololi Beach Resort — Website Concept',
          image: '/assets/portfolio/sample-4/kololi-beach-resort.jpg',
          category: 'UI/UX Design',
          description: 'Landing page concept and visual direction for a boutique hotel, presented as a pitch to win the client contract.',
          role: 'UI Designer',
          technologies: ['Figma', 'Adobe XD'],
        },
      ],
    },
    job_type: 'Full-Time',
    salary: 'GMD 22,000 – 32,000',
    plan: 'free',
    featured: false,
    approved: true,
    submitted_at: new Date(Date.now() - 86400000 * 4).toISOString(),
  },
  {
    id: 'sample-5',
    name: 'Isatou Baldeh',
    image: '',
    title: 'Programme Officer — NGO',
    category: 'NGO / Development',
    experience: '5–10 years',
    location: 'Banjul',
    availability: 'Open to Offers',
    summary: 'Experienced development professional with 6 years managing community projects in gender, health, and youth empowerment across The Gambia. Strong M&E background and excellent donor reporting skills. French speaker.',
    skills: 'Project Management, M&E, Donor Reporting, Community Engagement, French, English',
    skillsCategories: {
      technical: ['Monitoring & Evaluation (M&E)', 'Donor Reporting', 'Data Collection Tools (KoboToolbox)'],
      professional: ['Project Management', 'Community Engagement', 'Stakeholder Facilitation'],
      industry: ['Gender & Youth Empowerment', 'Public Health', 'Development'],
    },
    education: 'MA Development Studies — University of London (Distance), 2019',
    educationHistory: [
      { degree: 'MA Development Studies', institution: 'University of London (Distance)', year: '2019', type: 'degree', logo: 'https://media.licdn.com/dms/image/v2/D4E0BAQEOzeRRDtb0PA/company-logo_200_200/B4EZfvR0X.GwAU-/0/1752066115520/university_of_london_logo?e=2147483647&v=beta&t=MBo2lvrEX60enCX3fj2SDmVAEsxlpX5PTjrmGGaLEC4' },
      { degree: 'BA Sociology', institution: 'University of The Gambia', year: '2014', type: 'degree', logo: 'https://www.utg.edu.gm/wp-content/uploads/2022/11/unnamed.jpg' },
    ],
    workHistory: [
      {
        role: 'Programme Officer', company: 'UNFPA Gambia', period: '2019 – Present',
        description: 'Manage a portfolio of gender and youth empowerment programmes across three regions.',
        achievements: ['Scaled a pilot youth programme from 2 to 5 regions', 'Delivered donor reports rated "exemplary" for two consecutive cycles'],
        logo: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRozXngGeJbdJ1o5AF1e1pr2svFwZqy_9Ptp1tOv9jSnq7jgTzTNTUSc8L8&s=10',
      },
      {
        role: 'Project Assistant', company: 'ChildFund The Gambia', period: '2016 – 2019',
        description: 'Supported community health outreach and monitoring for child welfare projects.',
        logo: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRZlxm5UlLnDQP77K3y7KHnh3kgrXh4u9e7X13IR6vd2VY32zvGDCKaJWM&s=10',
      },
    ],
    email: 'isatou.baldeh@example.gm',
    phone: '+220 7XX XXXX',
    link: 'https://linkedin.com/in/isatou-baldeh',
    cv_link: '',
    portfolio: {
      featured: {
        title: 'Regional Youth Empowerment Scale-Up',
        image: '/assets/portfolio/sample-5/youth-empowerment.jpg',
        category: 'Programme Work',
        description: 'Led the scale-up of a youth livelihoods programme from a single-region pilot to five regions, coordinating local partners and donor reporting.',
        role: 'Programme Officer',
        technologies: ['M&E Frameworks', 'Donor Reporting', 'Stakeholder Coordination'],
      },
      projects: [
        {
          title: 'Maternal Health Outreach — Impact Case Study',
          image: '/assets/portfolio/sample-5/maternal-health-outreach.jpg',
          category: 'Impact / Case Study',
          description: 'Case study documenting outcomes of a community health outreach initiative across rural health centres.',
          role: 'Project Assistant',
          technologies: ['M&E', 'Community Engagement'],
        },
      ],
    },
    job_type: 'Full-Time',
    salary: 'Negotiable',
    plan: 'free',
    featured: false,
    approved: true,
    submitted_at: new Date(Date.now() - 86400000 * 5).toISOString(),
  },
  {
    id: 'sample-6',
    name: 'Yankuba Drammeh',
    image: '',
    title: 'IT Support Technician',
    category: 'IT & Tech',
    experience: '1–3 years',
    location: 'Brikama',
    availability: '1 Month',
    summary: 'CompTIA A+ certified technician with hands-on experience in hardware maintenance, network troubleshooting, and helpdesk support. Eager to grow into a systems administration role.',
    skills: 'CompTIA A+, Windows, Linux, Networking, Hardware, Helpdesk',
    // No skillsCategories / workHistory / educationHistory / portfolio —
    // deliberately left with only the original flat fields, so this
    // profile continues to exercise the fallback paths: flat skills
    // pills, single-item Education tab from the plain `education`
    // string, no Experience tab, and the Portfolio "hasn't added
    // work samples yet" empty state.
    education: 'HND Information Technology — MDI Gambia, 2022',
    email: 'yankuba.drammeh@example.gm',
    phone: '',
    link: '',
    cv_link: '',
    job_type: 'Full-Time',
    salary: 'GMD 15,000 – 20,000',
    plan: 'free',
    featured: false,
    approved: true,
    submitted_at: new Date(Date.now() - 86400000 * 6).toISOString(),
  },
];
