/* ============================================================
   "ANSWER A FEW QUESTIONS TO GENERATE" — one helper for every form

   A button opens it:
     <button type="button" data-guide="job-description" data-guide-for="pj-description" onclick="ghjGuide(this)">
   data-guide      which set of questions (KINDS below)
   data-guide-for  id of the text field; without it, the textarea in the same .form-group
   data-guide-max  longest text the field takes (or the field's own maxlength)

   It opens over the form, which stays as it is underneath. The text is put together in the browser from the
   person's own answers: nothing is sent anywhere, and nothing is claimed that they did not say.
   Text already in the field is only replaced when the person chooses so.

   To give another field this helper: add a kind here, and a button beside the field.
   ============================================================ */
(function () {
  /* ── Small language helpers ── */
  const squeeze = (s) => String(s || '').replace(/[ \t]+/g, ' ').trim();
  const bare = (s) => squeeze(s).replace(/[\s.,;:]+$/, '');
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const NAMES = /^(I|Gambia|Gambian|Banjul|Serekunda|Serrekunda|Brikama|Bakau|Kololi|Bijilo|Senegal|Dakar|Africa|African|English|French|Arabic|Mandinka|Wolof|Fula|Google|Microsoft|Excel|Word|PowerPoint|Facebook|Instagram|TikTok|LinkedIn|YouTube|WhatsApp|Canva|Figma|Sage|QuickBooks|Python|Java|Adobe|Photoshop|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|January|February|March|April|May|June|July|August|September|October|November|December)\b/;
  /** Small first letter inside a sentence, but names and abbreviations (Google Ads, NGO) stay as typed. */
  function low(s) {
    if (NAMES.test(s) || !/^[A-Z][a-z']*(\s+[^A-Z]|$|[,;])/.test(s)) return /^A\s/.test(s) ? 'a' + s.slice(1) : s;
    return s.charAt(0).toLowerCase() + s.slice(1);
  }
  const sentence = (s) => { const t = squeeze(s).replace(/[\s,;:]+$/, ''); return t ? cap(t) + (/[.!?]$/.test(t) ? '' : '.') : ''; };
  /** The rest of a sentence the question started: "We …". Drops the start if the person typed it again. */
  const rest = (s, start) => low(bare(start ? squeeze(s).replace(start, '') : s));
  /** A comma inside a number (50,000) does not split. */
  const list = (s) => String(s || '').split(/[;\n•]+|,(?!\d{3}\b)/).map((x) => bare(x).replace(/^(and|-)\s+/i, '')).filter(Boolean);
  const and = (items) => items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
  const bullets = (items) => items.map((x) => '• ' + cap(x)).join('\n');
  const an = (s) => (/^(hour|honest|[aeio]|u(?!ni|se|k\b))/i.test(s) && !/^(one|eu)/i.test(s) ? 'an ' : 'a ') + s;
  const years = (s) => { const t = bare(s).replace(/\s*(of\s+)?(relevant\s+)?(work\s+)?experience$/i, ''); return /^\d+\s*\+?$/.test(t) ? t + (t === '1' ? ' year' : ' years') : t; };
  const para = (...parts) => parts.filter(Boolean).join(' ');
  const blocks = (...parts) => parts.filter(Boolean).join('\n\n');
  const I = /^i\s+(have\s+)?/i;

  /** Shortens at the end of a line or sentence, never in the middle of a word. */
  function fit(text, max) {
    if (!max || text.length <= max) return text;
    const cut = text.slice(0, max);
    const end = Math.max(cut.lastIndexOf('\n'), cut.lastIndexOf('. ') + 1);
    return cut.slice(0, end > max * 0.5 ? end : Math.max(cut.lastIndexOf(' '), 1)).trim();
  }

  /* ── Reading what the form already knows ── */
  const byId = (id) => { const e = document.getElementById(id); return e ? squeeze(e.value) : ''; };
  const near = (field, box, sel) => { const e = field.closest(box) && field.closest(box).querySelector(sel); return e ? squeeze(e.value) : ''; };
  const inForm = (field, name) => near(field, 'form', '[name="' + name + '"]');

  /* ── Questions. q(name, question, example, options) ── */
  const q = (name, label, example, more) => Object.assign({ name, label, example }, more);
  const must = { required: true };
  const long = { long: true };
  const WORK_STEPS = [
    { title: 'Your role', ask: [
      q('did', 'What did you do in this role?', 'managed the company\'s social media accounts', { required: true, long: true, start: 'I…' }),
      q('duties', 'What were your main responsibilities?', 'planning content, writing monthly reports, training new staff', { long: true, many: true })] },
    { title: 'Tools and scope', ask: [
      q('tools', 'Which tools, systems or methods did you use?', 'Meta Ads, Google Analytics, Sage', { many: true }),
      q('scope', 'Who or what did you manage?', 'a team of 4 and a monthly budget of GMD 50,000', { start: 'I managed…' })] },
    { title: 'Challenges and results', ask: [
      q('challenge', 'What was a key challenge?', 'low engagement on our pages', { start: 'A key challenge was…' }),
      q('handled', 'How did you handle it?', 'changed the posting plan and answered every message', { start: 'I…' }),
      q('results', 'What improved because of your work?', 'followers grew by 40% in six months', long)] },
  ];
  const solved = (a) => para(a.challenge && 'A key challenge was ' + rest(a.challenge, /^(a key challenge was|the challenge was)\s+/i) + '.',
    a.handled && (a.challenge ? 'To solve it, I ' : 'I ') + rest(a.handled, I) + '.');

  const KINDS = {
    'job-description': {
      title: 'Job description', what: 'the job description',
      seed: (f) => ({ title: byIdIf(f, 'pj-description', 'pj-title') || inForm(f, 'title') || byIdIf(f, 'upd-job-field-description', 'upd-job-idf-title'),
        company: byIdIf(f, 'pj-description', 'pj-company') || byIdIf(f, 'upd-job-field-description', 'upd-job-idf-company'),
        employment: f.id === 'pj-description' ? (document.querySelector('input[name="jobtype"]:checked') || {}).value || '' : inForm(f, 'type') }),
      steps: [
        { title: 'The role', ask: [
          q('title', 'What is the job title?', 'Marketing Officer', must),
          q('purpose', 'What is the main purpose of the job?', 'manage our social media and help the company reach more customers', { required: true, long: true, start: 'You will…' }),
          q('department', 'Which team or department?', 'Marketing', { half: true }),
          q('manager', 'Who will they report to?', 'Head of Marketing', { half: true })] },
        { title: 'Day to day', ask: [
          q('duties', 'What are the main responsibilities?', 'manage social media accounts, run ad campaigns, write monthly reports', { required: true, long: true, many: true }),
          q('employment', 'Employment type', '', { half: true, choose: ['', 'Full Time', 'Part Time', 'Contract', 'Freelance', 'Internship'] }),
          q('place', 'Where is the work done?', '', { half: true, choose: ['', 'On-site', 'Remote', 'Hybrid'] }),
          q('hours', 'What are the working hours?', 'Monday to Friday, 9am to 5pm')] },
        { title: 'Why join', ask: [
          q('growth', 'What can the person learn, or grow into?', 'training in digital marketing, a path to team leader', { many: true }),
          q('why', 'Why is your company a good place to work?', 'supportive team, flexible hours, real impact in the community', { long: true, many: true }),
          q('extra', 'Anything else applicants should know?', 'Some travel outside Banjul is needed', long)] },
      ],
      build(a) {
        const team = bare(a.department).replace(/^(the|our)\s+/i, '');
        const kind = { 'Full Time': 'full-time', 'Part Time': 'part-time', Contract: 'contract', Freelance: 'freelance', Internship: 'internship' }[a.employment];
        const words = [a.place && a.place.toLowerCase(), kind].filter(Boolean).join(', ').replace(', internship', ' internship');
        return blocks(
          para((bare(a.company) || 'We') + (bare(a.company) ? ' is' : ' are') + ' looking for ' + an(bare(a.title)) +
              (team ? ' to join our ' + team + (/(team|department|unit|office|division|section|branch)$/i.test(team) ? '' : ' team') : '') +
              (a.manager ? ', reporting to the ' + bare(a.manager).replace(/^(the|our)\s+/i, '') : '') + '.',
            'You will ' + rest(a.purpose, /^(you will|to)\s+/i) + '.',
            words && 'This is ' + an(words) + (kind === 'internship' ? '.' : ' position.')),
          'Key responsibilities:\n' + bullets(list(a.duties)),
          a.hours && 'Working hours: ' + bare(a.hours) + '.',
          (a.why || a.growth) && 'What we offer:\n' + bullets(list(a.why).concat(list(a.growth))),
          sentence(a.extra));
      },
    },
    'job-requirements': {
      title: 'Requirements', what: 'the requirements',
      steps: [
        { title: 'Education and experience', ask: [
          q('education', 'Minimum education', '', { choose: ['', 'High School Diploma', 'Diploma or Certificate', "Bachelor's Degree", "Master's Degree", 'Professional Certification'], none: 'No formal requirement' }),
          q('years', 'How much experience is needed?', '2 years'),
          q('qualifications', 'Any other qualification?', 'ACCA Part 2, a valid driving licence', { many: true })] },
        { title: 'Skills', ask: [
          q('technical', 'Which practical or technical skills?', 'Microsoft Excel, Sage, financial reporting', { many: true }),
          q('soft', 'Which personal skills?', 'communication, teamwork, problem-solving', { many: true }),
          q('languages', 'Which languages?', 'English, Mandinka', { many: true })] },
        { title: 'Anything else', ask: [
          q('nice', 'What would be a bonus, but is not required?', 'Google Ads certificate', { many: true }),
          q('physical', 'Any physical or travel requirement?', 'able to travel to Basse once a month'),
          q('other', 'Any other requirement?', 'available to start in January', long)] },
      ],
      build(a) {
        const y = years(a.years);
        const each = (s) => list(s);
        return bullets([].concat(
          a.education ? 'Minimum education: ' + a.education : [],
          y ? (/^\d/.test(y) ? y + ' of relevant experience' : 'Experience: ' + low(y)) : [],
          each(a.qualifications),
          a.technical ? 'Good knowledge of ' + and(each(a.technical).map(low)) : [],
          a.soft ? 'Personal skills: ' + and(each(a.soft).map(low)) : [],
          a.languages ? (each(a.languages).length > 1 ? 'Languages: ' : 'Language: ') + and(each(a.languages).map(cap)) : [],
          bare(a.physical) || [], bare(a.other) || [],
          a.nice ? 'A bonus, but not required: ' + and(each(a.nice).map(low)) : []));
      },
    },
    'company-description': {
      title: 'Company description', what: 'the company description',
      seed: (f) => ({ name: byIdIf(f, 'ac-description', 'ac-name') || inForm(f, 'name') || byIdIf(f, 'upd-co-field-description', 'upd-co-idf-name'),
        industry: byIdIf(f, 'ac-description', 'ac-industry') || inForm(f, 'industry'), location: byIdIf(f, 'ac-description', 'ac-location') || inForm(f, 'location') }),
      steps: [
        { title: 'What you do', ask: [
          q('does', 'What does your company do?', 'build websites and software for local businesses', { required: true, long: true, start: 'We…' }),
          q('serves', 'Who are your customers?', 'shops, hotels and schools across The Gambia'),
          q('mission', 'What is your mission?', 'make good digital tools available to every Gambian business', { start: 'Our mission is to…' })] },
        { title: 'Working with you', ask: [
          q('culture', 'How would you describe your team?', 'A small, friendly team that learns together', long),
          q('strengths', 'What makes it a good place to work?', 'flexible hours, training, clear growth path', { long: true, many: true }),
          q('proud', 'Anything you have achieved?', 'We have served over 200 businesses since 2019')] },
      ],
      build(a) {
        const name = bare(a.name), place = /remote|multiple|other|various/i.test(a.location) ? '' : bare(a.location), field = /^other/i.test(a.industry) ? '' : bare(a.industry);
        const intro = name && (place || field) ? name + (place ? ' is based in ' + place : '') + (place && field ? ' and' : '') + (field ? ' works in the ' + field + ' sector' : '') + '.' : '';
        return blocks(
          para(intro, (intro || !name ? 'We ' : 'At ' + name + ', we ') + rest(a.does, /^we\s+/i) + '.', a.serves && 'Our customers are ' + rest(a.serves, /^our customers are\s+/i) + '.'),
          a.mission && 'Our mission is to ' + rest(a.mission, /^(our mission is )?to\s+/i) + '.',
          sentence(a.culture),
          a.strengths && 'Why work with us:\n' + bullets(list(a.strengths)),
          sentence(a.proud));
      },
    },
    summary: {
      title: 'Professional summary', what: 'your professional summary',
      seed: (f) => ({ title: byIdIf(f, 'b-summary', 'b-title') || byIdIf(f, 'tpp-summary', 'tpp-title') || inForm(f, 'headline'), years: inForm(f, 'experience_years').replace(/^0$/, ''), skills: inForm(f, 'skills') }),
      steps: [
        { title: 'Who you are', ask: [
          q('title', 'What is your job title or profession?', 'Accountant', must),
          q('years', 'How many years of experience?', '4 years', { half: true }),
          q('industry', 'In which industry?', 'banking', { half: true }),
          q('orgs', 'What kinds of organisations have you worked with?', 'local banks, NGOs', { many: true })] },
        { title: 'Your strengths', ask: [
          q('skills', 'What are your best skills?', 'financial reporting, budgeting, Microsoft Excel', { required: true, many: true }),
          q('strength', 'What do people value you for?', 'finding mistakes early and explaining numbers simply'),
          q('style', 'Which word describes you best?', '', { choose: ['', 'Reliable', 'Detail-oriented', 'Collaborative', 'Proactive', 'Creative', 'Results-driven'], none: 'Leave out' })] },
        { title: 'What you bring', ask: [
          q('achievement', 'Name one result you are proud of', 'Cut the monthly closing time from 10 days to 4'),
          q('certs', 'Any certificates or qualifications?', 'ACCA Part 2', { many: true }),
          q('looking', 'What kind of work are you looking for?', 'a full-time accounting job in Banjul', { start: 'Looking for…' })] },
      ],
      build(a) {
        const y = years(a.years), title = bare(a.title);
        return para(
          (a.style ? a.style + ' ' + title.replace(/^([A-Z])(?=[a-z]+(\s[a-z]|$))/, (c) => c.toLowerCase()) : cap(title)) +
            (y ? ' with ' + low(y) + ' of experience' + (a.industry ? ' in ' + low(bare(a.industry)) : '') : a.industry ? ' in ' + low(bare(a.industry)) : '') + '.',
          'Skilled in ' + and(list(a.skills).map(low)) + '.',
          a.orgs && 'Has worked with ' + and(list(a.orgs).map(low)) + '.',
          a.strength && 'Valued for ' + rest(a.strength, /^(valued|known) for\s+/i) + '.',
          a.achievement && 'Key achievement: ' + rest(a.achievement) + '.',
          a.certs && 'Holds ' + and(list(a.certs)) + '.',
          a.looking && 'Looking for ' + rest(a.looking, /^looking for\s+/i) + '.');
      },
    },
    work: {
      title: 'Role description', what: 'this role\'s description',
      seed: (f) => ({ role: near(f, '.wh-entry', '.wh-role') || near(f, '.exp-entry', '.exp-title'), org: near(f, '.wh-entry', '.wh-company') || near(f, '.exp-entry', '.exp-org') }),
      about: (s) => [s.role, s.org].filter(Boolean).join(' at '),
      steps: WORK_STEPS,
      build: (a) => para((a.role ? 'As ' + bare(a.role) + (a.org ? ' at ' + bare(a.org) : '') + ', I ' : a.org ? 'At ' + bare(a.org) + ', I ' : 'I ') + rest(a.did, I) + '.',
        a.duties && 'My responsibilities included ' + and(list(a.duties).map(low)) + '.',
        a.scope && 'I managed ' + rest(a.scope, /^(i\s+)?managed\s+/i) + '.',
        a.tools && 'I worked with ' + and(list(a.tools)) + '.',
        solved(a), a.results && 'Result: ' + rest(a.results) + '.'),
    },
    project: {
      title: 'Project description', what: 'this project\'s description',
      seed: (f) => ({ title: near(f, '.pf-entry', '.pf-title') }), about: (s) => s.title,
      steps: [
        { title: 'The project', ask: [
          q('was', 'What was the project?', 'A new website for a hotel in Kololi', { required: true, long: true }),
          q('goal', 'What was it meant to achieve?', 'bring in more direct bookings', { start: 'The goal was to…' })] },
        { title: 'Your part', ask: [
          q('did', 'What did you do yourself?', 'designed the pages and built the booking form', { required: true, long: true, start: 'I…' }),
          q('tools', 'Which tools or methods did you use?', 'Figma, WordPress', { many: true })] },
        { title: 'Challenges and results', ask: [
          WORK_STEPS[2].ask[0], WORK_STEPS[2].ask[1],
          q('results', 'What was the result?', 'direct bookings doubled in three months', long),
          q('learned', 'What did you learn?', 'test early with real customers', { start: 'I learned to…' })] },
      ],
      build: (a) => para(sentence(a.was), a.goal && 'The goal was to ' + rest(a.goal, /^(the goal was )?to\s+/i) + '.', 'I ' + rest(a.did, I) + '.',
        a.tools && 'Tools used: ' + and(list(a.tools)) + '.', solved(a), a.results && 'Result: ' + rest(a.results) + '.',
        a.learned && 'I learned to ' + rest(a.learned, /^(i learned )?to\s+/i) + '.'),
    },
    achievement: {
      title: 'Achievement description', what: 'this description',
      seed: (f) => ({ title: near(f, '.ach-entry', '.ach-title') }), about: (s) => s.title,
      steps: [
        { title: 'What you did', ask: [
          q('goal', 'What was the goal?', 'reach more young customers', { start: 'The goal was to…' }),
          q('actions', 'What did you do yourself?', 'designed the plan, led the team, wrote the posts', { required: true, long: true, many: true, start: 'I…' })] },
        { title: 'What came of it', ask: [
          q('result', 'What was the result?', 'followers grew by 60% in three months', { required: true, long: true }),
          q('shows', 'What does it show about you?', 'ability to turn a plan into results', { start: 'It shows my…' })] },
      ],
      build: (a) => para(a.goal && 'The goal was to ' + rest(a.goal, /^(the goal was )?to\s+/i) + '.', 'I ' + and(list(a.actions).map((x) => rest(x, I))) + '.',
        'Result: ' + rest(a.result) + '.', a.shows && 'It shows my ' + rest(a.shows, /^(it shows )?my\s+/i) + '.'),
    },

    /* ── Cover letter, one paragraph at a time ── */
    'letter-opening': {
      title: 'Opening paragraph', what: 'the opening paragraph', seed: letterSeed,
      steps: [{ title: 'Why you are writing', ask: [
        q('job', 'Which job are you applying for?', 'Accounts Assistant', must),
        q('who', 'Who are you, in a few words?', 'an accountant with 4 years of experience in banking', { required: true, start: 'I am…' }),
        q('why', 'Why do you want this job?', 'I want to use my reporting skills in a growing company', long)] }],
      build: (a) => para(applying(a), 'I am ' + rest(a.who, /^i am\s+/i) + '.', sentence(a.why)),
    },
    'letter-skills': {
      title: 'Why you are the right fit', what: 'this paragraph', seed: letterSeed,
      steps: [{ title: 'Your skills', ask: [
        q('skills', 'Which of your skills does this job need?', 'budgeting, reporting, Microsoft Excel', { required: true, many: true }),
        q('proof', 'When did you use them?', 'prepared the monthly accounts at Trust Bank', { long: true, start: 'For example, I…' }),
        q('help', 'How would you help this employer?', 'close the books faster and with fewer mistakes', { start: 'I can help you…' })] }],
      build: (a) => para('My main strengths for this job are ' + and(list(a.skills).map(low)) + '.', a.proof && 'For example, I ' + rest(a.proof, /^(for example,?\s*)?(i\s+)?/i) + '.',
        a.help && 'I can help you ' + rest(a.help, /^(i can help you )?(to\s+)?/i) + '.'),
    },
    'letter-achievement': {
      title: 'Your key achievement', what: 'this paragraph', seed: letterSeed,
      steps: [{ title: 'One thing you did well', ask: [
        q('did', 'What did you do?', 'introduced a simple stock system at my last job', { required: true, long: true, start: 'I…' }),
        q('result', 'What was the result?', 'losses fell by 20% in one year', long),
        q('learned', 'What did it teach you?', 'plan carefully and keep people informed', { start: 'It taught me to…' })] }],
      build: (a) => para('One achievement I am proud of: I ' + rest(a.did, I) + '.', a.result && 'As a result, ' + rest(a.result, /^as a result,?\s+/i) + '.', a.learned && 'It taught me to ' + rest(a.learned, /^(it taught me )?to\s+/i) + '.'),
    },
    'letter-company': {
      title: 'Why this organisation', what: 'this paragraph', seed: letterSeed,
      steps: [{ title: 'Why them', ask: [
        q('admire', 'What do you like about this organisation?', 'the way you support farmers in rural areas', { required: true, long: true, start: 'I admire…' }),
        q('give', 'What would you like to do there?', 'help more farmers get fair prices', { start: 'I would like to…' })] }],
      build: (a) => para((a.company ? 'What draws me to ' + bare(a.company) + ' is simple: I' : 'I') + ' admire ' + rest(a.admire, /^i admire\s+/i) + '.', a.give && 'I would like to ' + rest(a.give, /^(i would like )?to\s+/i) + '.'),
    },
    'letter-closing': {
      title: 'Closing paragraph', what: 'the closing paragraph',
      seed: () => ({ contact: byId('cl-phone') || byId('cl-email') }),
      steps: [{ title: 'Next step', ask: [
        q('when', 'When can you come for an interview?', 'any weekday after 2pm', { required: true, start: 'I am available…' }),
        q('start', 'When could you start work?', 'one month after an offer', { start: 'I can start…' }),
        q('contact', 'How should they reach you?', 'your phone number or email')] }],
      build: (a) => para('Thank you for taking the time to read my application.', 'I am available for an interview ' + rest(a.when, /^i am available\s+(for an interview\s+)?/i) + '.',
        a.start && 'I can start ' + rest(a.start, /^i can start\s+/i) + '.', a.contact && 'You can reach me at ' + bare(a.contact) + '.', 'I look forward to hearing from you.'),
    },
    'cover-letter': {
      title: 'Cover letter', what: 'your cover letter',
      seed: (f, b) => ({ job: b.dataset.guideJob || '' }), about: (s) => s.job,
      steps: [
        { title: 'You and this job', ask: [
          q('who', 'Who are you, in a few words?', 'an accountant with 4 years of experience in banking', { required: true, start: 'I am…' }),
          q('skills', 'Which of your skills does this job need?', 'budgeting, reporting, Microsoft Excel', { required: true, many: true }),
          q('did', 'Name one thing you did well', 'introduced a stock system that cut losses by 20%', { long: true, start: 'I…' })] },
        { title: 'Why, and when', ask: [
          q('why', 'Why do you want this job?', 'I want to use my reporting skills in a growing company', { required: true, long: true }),
          q('when', 'When are you available for an interview?', 'any weekday after 2pm', { start: 'I am available…' }),
          q('name', 'Your name, for the end of the letter', 'Awa Ceesay')] },
      ],
      build: (a) => blocks('Dear Hiring Manager,', para(applying(a), 'I am ' + rest(a.who, /^i am\s+/i) + '.', sentence(a.why)),
        para('My main strengths for this job are ' + and(list(a.skills).map(low)) + '.', a.did && 'One achievement I am proud of: I ' + rest(a.did, I) + '.'),
        para('Thank you for taking the time to read my application.', a.when && 'I am available for an interview ' + rest(a.when, /^i am available\s+(for an interview\s+)?/i) + '.', 'I look forward to hearing from you.'),
        a.name && 'Yours sincerely,\n' + bare(a.name)),
    },

    /* ── Messages ── */
    'service-request': {
      title: 'Social media request', what: 'your request',
      steps: [{ title: 'What you need', ask: [
        q('need', 'What would you like us to do?', 'design and post our job adverts', { required: true, long: true, start: 'Please…' }),
        q('where', 'On which platforms?', 'Facebook, LinkedIn', { many: true, half: true }),
        q('often', 'How often?', 'two posts a week', { half: true }),
        q('when', 'From when, and for how long?', 'January to March'),
        q('links', 'Links to your pages', 'facebook.com/yourcompany')] }],
      build: (a) => blocks('Please ' + rest(a.need, /^(please|we would like you to|we need you to)\s+/i) + '.',
        [a.where && 'Platforms: ' + and(list(a.where)), a.often && 'How often: ' + low(bare(a.often)), a.when && 'Period: ' + bare(a.when), a.links && 'Our pages: ' + squeeze(a.links)].filter(Boolean).join('\n')),
    },
    'talent-message': {
      title: 'Message', what: 'your message',
      seed: (f, b) => ({ person: b.dataset.guidePerson || '' }), about: (s) => s.person && 'your message to ' + s.person,
      steps: [{ title: 'Your message', ask: [
        q('from', 'Who are you writing for?', 'Kombo Beach Hotel'),
        q('role', 'What work do you have?', 'a front desk manager, full time in Kololi', { required: true, start: 'We are looking for…' }),
        q('why', 'What did you like about their profile?', 'your hotel experience and your languages', { start: 'I liked…' }),
        q('next', 'What should they do next?', 'send me your CV and a time to call', { start: 'Please…' })] }],
      build: (a) => blocks('Hello' + (a.person ? ' ' + bare(a.person).split(' ')[0] : '') + ',',
        para(a.from && 'I am writing from ' + bare(a.from) + '.', 'We are looking for ' + rest(a.role, /^we are looking for\s+/i) + '.', a.why && 'I liked ' + rest(a.why, /^i liked\s+/i) + '.'),
        a.next ? 'If you are interested, please ' + rest(a.next, /^please\s+/i) + '.' : 'If you are interested, please answer this message.'),
    },

    /* ── Discover ── */
    'discover-video': {
      title: 'About this video', what: 'the text for this video',
      steps: [{ title: 'The video', ask: [
        q('about', 'What does the video show?', 'how to answer the most common interview questions', { required: true, long: true, start: 'It shows…' }),
        q('helps', 'Why is it useful?', 'prepare for your first interview', { required: true, long: true, start: 'It helps you…' }),
        q('who', 'Who is it for?', 'students, people looking for their first job', { many: true }),
        q('know', 'Anything people should know, such as a date or a place?', 'Applications close on 10 January')] }],
      build: (a) => para('This video shows ' + rest(a.about, /^(it|this video|the video)\s+shows\s+/i) + '.', 'It helps you ' + rest(a.helps, /^(it\s+)?helps\s+you\s+(to\s+)?|^to\s+/i) + '.',
        a.who && 'It is useful for ' + and(list(a.who).map(low)) + '.', sentence(a.know)),
    },
    'discover-post': {
      title: 'Your post', what: 'the text of your post',
      seed: () => ({ headline: byId('disc-title') }), about: (s) => s.headline,
      steps: [
        { title: 'Your news', ask: [
          q('main', 'What do you want to tell people?', 'Free computer training starts in Serekunda in January', { required: true, long: true }),
          q('why', 'Why does it matter to them?', 'Many office jobs ask for computer skills', long),
          q('who', 'Who is it for?', 'school leavers, people looking for work', { many: true })] },
        { title: 'The details', ask: [
          q('points', 'What are the most important points?', 'no experience needed, bring your ID card, places are limited', { long: true, many: true }),
          q('when', 'When and where?', 'Monday 12 January at 9am, Serekunda'),
          q('next', 'What should people do next?', 'send your name to the organiser before Friday', { start: 'Please…' })] },
      ],
      build: (a) => blocks(para(sentence(a.main), sentence(a.why), a.who && 'This is for ' + and(list(a.who).map(low)) + '.'),
        a.points && 'Good to know:\n' + bullets(list(a.points)), a.when && 'When and where: ' + bare(a.when) + '.', a.next && 'Please ' + rest(a.next, /^please\s+/i) + '.'),
    },
  };
  function byIdIf(field, id, from) { return field.id === id ? byId(from) : ''; }
  function letterSeed() { return { job: byId('cl-job-title'), company: byId('cl-company'), source: byId('cl-job-source') }; }
  function applying(a) {
    return 'I am writing to apply for the ' + (bare(a.job) ? bare(a.job).replace(/^the\s+/i, '') + ' job' : 'job') + (a.company ? ' at ' + bare(a.company) : '') + (a.source ? ', which I found through ' + bare(a.source) : '') + '.';
  }

  /* ── The screen ── */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const remembered = new WeakMap(); // field → answers, so that closing the helper or trying again loses nothing
  let now = null;       // { kind, field, button, answers, step, max, root, text }
  let ignoreBack = false;

  function open(button) {
    if (now) return;
    const kind = KINDS[button.dataset.guide];
    const group = button.closest('.form-group, .cl-para-item');
    const field = button.dataset.guideFor ? document.getElementById(button.dataset.guideFor) : group && group.querySelector('textarea');
    if (!kind || !field) { toast('This helper could not open. Refresh the page and try again.', 'error', 5000); return; }
    const known = kind.seed ? kind.seed(field, button) : {};
    const before = remembered.get(field) || {};
    // What the form says now wins for facts the helper does not ask about; otherwise keep the person's own answer.
    const asked = new Set(kind.steps.flatMap((s) => s.ask.map((x) => x.name)));
    const answers = Object.assign({}, known, before);
    Object.keys(known).forEach((k) => { if (!asked.has(k)) answers[k] = known[k]; });
    now = { kind, field, button, answers, known, step: 0, max: Number(button.dataset.guideMax) || (field.maxLength > 0 ? field.maxLength : 0) };
    now.root = document.createElement('div');
    now.root.id = 'ghj-guide'; now.root.className = 'ghj-guide';
    now.root.setAttribute('role', 'dialog'); now.root.setAttribute('aria-modal', 'true'); now.root.setAttribute('aria-labelledby', 'ghj-guide-title');
    now.root.addEventListener('click', onClick);
    now.root.addEventListener('submit', (e) => { e.preventDefault(); next(); });
    // A form in a <dialog> window lies above everything else on the page, so the helper goes inside it.
    (button.closest('dialog[open]') || document.body).appendChild(now.root);
    document.documentElement.classList.add('ghj-guide-open');
    history.pushState({ ghjGuide: true }, '', location.href); // the phone's Back button closes the helper, not the form
    draw();
  }

  function frame(inner) {
    const { kind, known } = now;
    const about = kind.about && kind.about(known);
    now.root.innerHTML = '<div class="tb-topbar"><div class="tb-topbar-inner"><div class="tb-topbar-left"><h2 class="tb-topbar-title" id="ghj-guide-title">' + esc(kind.title) + '</h2>' +
      '<p class="tb-topbar-sub">Answer a few questions and we write ' + esc(kind.what) + ' for you' + (about ? '. For: ' + esc(about) : '') + '</p></div>' +
      '<div class="tb-topbar-right"><button type="button" class="btn btn-ghost btn-sm" data-do="close">← Back to the form</button></div></div></div>' +
      '<div class="qa-page-wrap">' + inner + '</div>';
    now.root.scrollTop = 0;
  }

  function question(x, value) {
    const id = 'ghj-guide-' + x.name;
    const hint = [x.start && 'Finish the sentence: “' + x.start + '”', x.many && 'Put a comma between them.'].filter(Boolean).join(' ');
    const attrs = ' class="form-control" id="' + id + '" name="' + x.name + '"' + (x.required ? ' aria-required="true"' : '') + (hint ? ' aria-describedby="' + id + '-hint"' : '');
    const control = x.choose
      ? '<select' + attrs + '>' + x.choose.map((o) => '<option value="' + esc(o) + '"' + (o === value ? ' selected' : '') + '>' + esc(o || x.none || 'Choose (optional)') + '</option>').join('') + '</select>'
      : x.long ? '<textarea' + attrs + ' rows="3" maxlength="600" placeholder="e.g. ' + esc(x.example) + '">' + esc(value) + '</textarea>'
        : '<input type="text"' + attrs + ' maxlength="200" placeholder="e.g. ' + esc(x.example) + '" value="' + esc(value) + '">';
    return '<div class="form-group' + (x.half ? ' ghj-guide-half' : '') + '"><label for="' + id + '">' + esc(x.label) + (x.required ? ' *' : x.choose ? '' : ' <span class="ghj-guide-optional">(optional)</span>') + '</label>' +
      (hint ? '<div class="builder-tip" id="' + id + '-hint">' + esc(hint) + '</div>' : '') + control + '</div>';
  }

  function draw() {
    const { kind, step, answers } = now;
    const s = kind.steps[step], count = kind.steps.length;
    frame((count > 1 ? '<div class="qa-progress-wrap"><div class="qa-progress-dots">' + kind.steps.map((_, i) => '<div class="qa-progress-dot' + (i <= step ? ' done' : '') + '"></div>').join('') + '</div></div>' : '') +
      '<form class="qa-step" novalidate><p class="qa-step-label">' + (count > 1 ? 'Step ' + (step + 1) + ' of ' + count : 'One step') + '</p><h3 class="qa-step-title">' + esc(s.title) + '</h3>' +
      '<div class="ghj-guide-fields">' + s.ask.map((x) => question(x, answers[x.name] || '')).join('') + '</div><p class="ghj-guide-error" role="alert"></p>' +
      '<div class="qa-nav-row">' + (step ? '<button type="button" class="btn btn-ghost" data-do="previous">← Previous</button>' : '<button type="button" class="btn btn-ghost" data-do="close">Cancel</button>') +
      '<button type="submit" class="btn btn-gold">' + (step + 1 < count ? 'Next' : 'Generate') + '</button></div></form>');
    focusFirst();
  }
  function focusFirst() {
    const fields = Array.from(now.root.querySelectorAll('input, textarea, select'));
    const to = fields.find((x) => !x.value && x.tagName !== 'SELECT') || fields[0] || now.root.querySelector('.qa-nav-row .btn-gold');
    if (to) to.focus();
  }

  function keep() {
    if (!now) return;
    now.root.querySelectorAll('.ghj-guide-fields [name]').forEach((x) => { now.answers[x.name] = x.value; });
    remembered.set(now.field, now.answers);
  }

  function next() {
    keep();
    const { kind, step, answers, root } = now;
    const missing = kind.steps[step].ask.find((x) => x.required && !bare(answers[x.name]));
    if (missing) {
      const el = root.querySelector('[name="' + missing.name + '"]');
      root.querySelectorAll('[aria-invalid]').forEach((x) => x.removeAttribute('aria-invalid'));
      el.setAttribute('aria-invalid', 'true');
      root.querySelector('.ghj-guide-error').textContent = 'Please answer: ' + missing.label;
      el.focus();
      return;
    }
    if (step + 1 < kind.steps.length) { now.step++; draw(); return; }
    generate();
  }

  function generate() {
    let text = '';
    try { text = fit(now.kind.build(Object.assign({}, now.answers)), now.max); }
    catch (err) {
      console.error('[guided]', err);
      frame('<div role="alert"><h3 class="qa-step-title">The text could not be written</h3><p class="qa-step-sub">Your answers are kept, and your form was not changed.</p></div>' +
        '<div class="qa-nav-row"><button type="button" class="btn btn-ghost" data-do="answers">Change my answers</button><button type="button" class="btn btn-gold" data-do="retry">Try again</button></div>');
      focusFirst();
      return;
    }
    if (!text) { now.root.querySelector('.ghj-guide-error').textContent = 'Please answer at least one question first.'; return; }
    now.text = text;
    if (now.field.value.trim()) choose(); else put(text, 'Text written. Read it and change anything you like.');
  }

  /** The field already has text: the person decides what happens to it. */
  function choose() {
    const old = now.field.value.trim();
    const both = old + '\n\n' + now.text;
    const tooLong = now.max && both.length > now.max;
    frame('<h3 class="qa-step-title">You already wrote something here</h3><p class="qa-step-sub">Nothing has changed yet. What should we do with the new text?</p>' +
      '<div class="ghj-guide-text"><b>Your text now</b><p>' + esc(old) + '</p></div><div class="ghj-guide-text is-new"><b>New text</b><p>' + esc(now.text) + '</p></div>' +
      (tooLong ? '<p class="qa-step-sub">Both together are too long for this field (at most ' + now.max + ' characters).</p>' : '') +
      '<div class="qa-nav-row ghj-guide-choices"><button type="button" class="btn btn-gold" data-do="replace">Replace my text</button>' +
      (tooLong ? '' : '<button type="button" class="btn btn-outline" data-do="add">Add below my text</button>') +
      '<button type="button" class="btn btn-ghost" data-do="close">Keep my text</button><button type="button" class="btn btn-ghost" data-do="answers">Change my answers</button></div>');
    now.root.querySelector('[data-do="close"].btn-ghost:not(.btn-sm)').focus();
  }

  function put(text, message) {
    const field = now.field;
    if (!field.isConnected) { close(); toast('That form is no longer open. Open it again and try once more.', 'error', 5000); return; }
    field.value = text;
    // The same events as typing: counters, previews and drafts follow by themselves.
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.dispatchEvent(new Event('change', { bubbles: true }));
    if (field.closest('#view-builder')) autoSave();
    if (field.closest('#view-coverletter')) saveCoverLetterData();
    close();
    toast(message, 'gold', 4000);
  }

  function close(byBack) {
    if (!now) return;
    keep();
    const { root, field, button } = now;
    now = null;
    root.remove();
    document.documentElement.classList.remove('ghj-guide-open');
    const to = field.isConnected ? field : button;
    if (to.isConnected) { to.focus({ preventScroll: true }); to.scrollIntoView({ block: 'center' }); }
    if (!byBack && history.state && history.state.ghjGuide) { ignoreBack = true; history.back(); }
  }

  function onClick(e) {
    const b = e.target.closest('[data-do]');
    if (!b || !now) return;
    const act = b.dataset.do;
    if (act === 'close') close();
    else if (act === 'previous') { keep(); now.step--; draw(); }
    else if (act === 'answers') { now.step = 0; draw(); }
    else if (act === 'retry') generate();
    else if (act === 'replace') put(now.text, 'Your text was replaced. Read it and change anything you like.');
    else if (act === 'add') put(now.field.value.trim() + '\n\n' + now.text, 'Text added below yours. Read it and change anything you like.');
  }

  document.addEventListener('keydown', (e) => {
    if (!now) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
    if (e.key !== 'Tab') return;
    const stops = Array.from(now.root.querySelectorAll('button, input, select, textarea'));
    const first = stops[0], last = stops[stops.length - 1];
    if (!now.root.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }, true);

  /** Escape, or Back on a phone, while the helper is over a <dialog>: only the helper closes. */
  document.addEventListener('cancel', (e) => { if (now && e.target.contains(now.root)) { e.preventDefault(); close(); } }, true);

  window.ghjGuide = open;
  /** Asked first by the site's Back handler (script.js): true means this Back only closed the helper. */
  window.ghjGuideBack = function () {
    if (ignoreBack) { ignoreBack = false; return true; }
    if (!now) return false;
    close(true);
    return true;
  };
  window.GHJ_GUIDE_KINDS = KINDS; // read by the tests
})();
