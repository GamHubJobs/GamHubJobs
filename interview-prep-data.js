/* ============================================================
   JOB-INTEGRATED INTERVIEW PRACTICE — DATA
   interview-prep-data.js

   Interview practice is a capability of each job listing, not a
   standalone feature: interview-prep.js makes questions from the
   selected job (and its company profile) and adds professional ones
   for its field from interview-bank*.js. This file holds:

   IP_LEVELS  — seniority levels inferred from the job
   IP_TRAITS  — competency templates. When a job's requirements
                mention a trait (e.g. "attention to detail"), the
                matching template becomes a behavioural question for
                that job, quoting the job's own requirement text.
                  match   regex tested against a requirement line
                  q       question (${title} = job title)
                  terms   evidence terms for the relevance score
                  follow  follow-up questions
   IP_GUIDES  — interview technique notes, shown only as in-context
                help inside a job's practice workspace and feedback.
   ============================================================ */

const IP_LEVELS = {
  1: { name: 'Entry level' },
  2: { name: 'Mid level' },
  3: { name: 'Senior / leadership' },
};

const IP_TRAITS = [
  { key: 'communication', label: 'communication skills', match: /communicat|interpersonal|written and verbal|verbal and written|presentation/i,
    q: 'This role asks for strong communication skills. Tell me about a time your communication made a real difference at work, in your studies or in your community.',
    terms: ['explained', 'presented', 'wrote', 'report', 'listened', 'clearly', 'audience', 'meeting', 'email', 'understood'],
    follow: ['How do you adapt your communication for different audiences?', 'Tell me about a time you were misunderstood. What did you change?'] },
  { key: 'organisation', label: 'organisation and deadlines', match: /organis|organiz|deadline|multiple (tasks|assignments)|multitask|prioriti|time management/i,
    q: 'The ${title} role involves managing several tasks and deadlines. Describe a time you had competing deadlines — how did you organise and prioritise your work?',
    terms: ['prioritised', 'prioritized', 'deadline', 'schedule', 'plan', 'list', 'organised', 'organized', 'urgent', 'on time'],
    follow: ['What tools or habits do you use to stay organised?', 'What would you do if you realised you could not meet a deadline?'] },
  { key: 'detail', label: 'attention to detail', match: /attention to detail|detail[- ]oriented|accura|precision/i,
    q: 'Attention to detail is important for this ${title} position. Give an example of when your attention to detail caught or prevented a mistake.',
    terms: ['checked', 'noticed', 'error', 'mistake', 'accuracy', 'accurate', 'double-check', 'reviewed', 'discrepancy', 'verified'],
    follow: ['How do you check your own work before submitting it?', 'Tell me about a mistake that slipped through. What did you change afterwards?'] },
  { key: 'independent', label: 'working independently', match: /independent|self[- ]motivated|self[- ]starter|proactive|initiative|minimal supervision/i,
    q: 'This role requires someone who can work independently. Tell me about a time you took ownership of work with little supervision.',
    terms: ['independently', 'ownership', 'initiative', 'on my own', 'without', 'took responsibility', 'decided', 'proactive'],
    follow: ['When do you decide to ask for help rather than continue on your own?', 'How do you keep your manager informed when working independently?'] },
  { key: 'problem', label: 'analytical and problem-solving ability', match: /problem[- ]solving|analytical|analysis|numerical|critical thinking/i,
    q: 'The ${title} role calls for analytical and problem-solving ability. Describe a problem you analysed and solved — walk me through your thinking.',
    terms: ['analysed', 'analyzed', 'identified', 'root cause', 'investigated', 'data', 'solution', 'options', 'solved', 'resolved'],
    follow: ['How did you know your solution worked?', 'What would you do differently with more time or information?'] },
  { key: 'integrity', label: 'integrity and confidentiality', match: /integrity|confidential|discretion|ethic|honest|trustworth/i,
    q: 'This position requires integrity and confidentiality. Describe a situation where you handled sensitive information or had to do the right thing when it was difficult.',
    terms: ['confidential', 'policy', 'integrity', 'honest', 'refused', 'reported', 'trust', 'sensitive', 'procedure', 'privacy'],
    follow: ['What would you do if a senior colleague asked you to bend a rule?', 'How do you protect confidential information day to day?'] },
  { key: 'team', label: 'teamwork', match: /team|collaborat|work with others|colleagues/i,
    q: 'Tell me about a time you worked as part of a team to achieve something you could not have done alone. What was your specific contribution?',
    terms: ['team', 'together', 'my role', 'supported', 'shared', 'helped', 'colleagues', 'coordinated'],
    follow: ['How do you handle a team member who is not contributing?', 'What role do you usually take in a team?'] },
  { key: 'pressure', label: 'working under pressure', match: /pressure|fast[- ]paced|demanding|stress/i,
    q: 'This role can be demanding. Tell me about a time you performed well under pressure.',
    terms: ['pressure', 'calm', 'deadline', 'prioritised', 'prioritized', 'focused', 'urgent', 'managed'],
    follow: ['How do you look after yourself during busy periods?', 'What signs tell you that you are taking on too much?'] },
  { key: 'customer', label: 'customer and client focus', match: /customer|client|patient|guest|service/i,
    q: 'The ${title} role involves working with customers or clients. Describe a time you handled a difficult customer or client situation.',
    terms: ['customer', 'client', 'listened', 'apologised', 'apologized', 'solution', 'resolved', 'satisfied', 'followed up'],
    follow: ['What would you do if you could not give the customer what they wanted?', 'How do you build long-term relationships with clients?'] },
  { key: 'leadership', label: 'leadership', match: /lead|supervis|manag(e|ing) (a |the )?(team|staff)|mentor|people management/i,
    q: 'This role involves leading others. Describe how you have led or supervised people to deliver a result.',
    terms: ['led', 'team', 'supervised', 'delegated', 'motivated', 'coached', 'targets', 'results', 'feedback'],
    follow: ['How do you handle an underperforming team member?', 'How would your team describe your leadership style?'] },
  { key: 'sales', label: 'sales and business development', match: /sales|business development|targets|prospect|negotiat/i,
    q: 'This role has a sales or business-development focus. Tell me about a time you identified a new client or opportunity and converted it.',
    terms: ['client', 'prospect', 'proposal', 'target', 'closed', 'converted', 'negotiated', 'follow up', 'sales', 'revenue'],
    follow: ['How do you handle a client who says your price is too high?', 'How do you keep track of potential clients?'] },
];

const IP_GUIDES = [
  {
    id: 'common', icon: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"/></svg>', title: 'How to answer common interview questions', tag: 'Foundations',
    summary: 'Most interviews reuse a small set of questions. Preparing a structured answer for each removes most of the stress.',
    points: [
      'Research the employer: its services, recent news, mission and the job advert. Note 3 facts you can mention.',
      'Map the job advert: list each requirement and write one example from your experience that proves it.',
      'Prepare answers for: tell me about yourself, why this job, strengths, weaknesses, a challenge, a teamwork example, why you are leaving, and salary.',
      'Keep most answers between one and two minutes. Long answers lose attention; short ones lack evidence.',
      'Answer the question asked, then stop. If unsure, ask: “Would you like me to give an example?”',
    ],
    dos: ['Use specific examples with results', 'Link answers back to the role', 'Practise out loud, not just in your head'],
    donts: ['Memorise word-for-word scripts', 'Criticise previous employers', 'Give one-word answers'],
  },
  {
    id: 'star', icon: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z"/></svg>', title: 'The STAR technique', tag: 'Technique',
    summary: 'STAR (Situation, Task, Action, Result) gives behavioural and competency answers a clear, convincing structure.',
    points: [
      'Situation — set the scene briefly: where you were and what was happening (1–2 sentences).',
      'Task — what you were responsible for or the goal you had to achieve.',
      'Action — the specific steps YOU took. This is the longest part; use “I”, not only “we”.',
      'Result — what happened because of your actions. Use numbers where honest (time saved, % improved, people reached), and add what you learned.',
      'Prepare 6–8 STAR stories that cover teamwork, conflict, pressure, leadership, mistakes, initiative and customer service. One story can often answer several questions.',
    ],
    dos: ['Spend about 60% of the answer on Action', 'End with a result and a lesson', 'Choose recent, relevant stories'],
    donts: ['Describe hypothetical behaviour when asked for a real example', 'Spend most of the answer on background', 'Leave out the result'],
    example: 'S: Our branch had long queues at month-end. T: I was asked to reduce waiting time. A: I tracked peak hours for two weeks, proposed opening one extra counter at those times and created a quick-service line for simple transactions. R: Average waiting time fell noticeably and customer complaints dropped that quarter.',
  },
  {
    id: 'introduce', icon: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 11V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2"/><path d="M14 10V4a2 2 0 0 0-2-2 2 2 0 0 0-2 2v2"/><path d="M10 10.5V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/></svg>', title: 'Introducing yourself professionally', tag: 'Foundations',
    summary: '“Tell me about yourself” sets the tone of the interview. Use a 60–90 second Present → Past → Future structure.',
    points: [
      'Present: your current role or studies and the core of what you do.',
      'Past: one or two relevant experiences and one achievement that proves your value.',
      'Future: what you are looking for and why this role is the right next step.',
      'Tailor it to each job — highlight the parts of your background that match the advert.',
      'Greet properly when you arrive: a smile, a clear “Good morning”, your name, and a handshake if offered (follow local and personal norms).',
    ],
    dos: ['Keep it professional and relevant', 'Rehearse until it sounds natural', 'Finish by connecting to the role'],
    donts: ['Start with your birthplace and family history', 'Recite your CV', 'Go over two minutes'],
  },
  {
    id: 'strengths', icon: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18"/><path d="m19 8 3 8a5 5 0 0 1-6 0zV7"/><path d="M3 7h1a17 17 0 0 0 8-2 17 17 0 0 0 8 2h1"/><path d="m5 8 3 8a5 5 0 0 1-6 0zV7"/><path d="M7 21h10"/></svg>', title: 'Discussing strengths and weaknesses', tag: 'Foundations',
    summary: 'Interviewers test self-awareness. Strengths need evidence; weaknesses need a genuine improvement plan.',
    points: [
      'Choose 2–3 strengths that the job advert clearly values, and prepare an example for each.',
      'Choose a real weakness that is not essential to the job (e.g. public speaking for an accounting role).',
      'Explain what you are actively doing to improve it — a course, practice, feedback — and the progress so far.',
      'Avoid disguised strengths such as “I am a perfectionist” — interviewers hear these constantly.',
    ],
    dos: ['Be honest and specific', 'Show progress', 'Keep a positive, growth-focused tone'],
    donts: ['Say you have no weaknesses', 'Name a weakness that disqualifies you', 'Over-explain'],
  },
  {
    id: 'salary', icon: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/></svg>', title: 'Handling salary expectation questions', tag: 'Negotiation',
    summary: 'Salary questions are a normal part of recruitment. Prepare a researched range and discuss it calmly.',
    points: [
      'Research before the interview: talk to people in similar roles, check job adverts that list pay, and consider the employer type (public sector, NGO, private, international).',
      'Consider the whole package: allowances, transport, health cover, training, leave and progression.',
      'If asked early, you can say you would like to learn more about the responsibilities first, or invite the employer to share their budgeted range.',
      'If you give a figure, give a realistic range with the lower end being an amount you would genuinely accept.',
      'Note: GamHub Jobs does not publish salary benchmarks here — pay varies widely by employer, sector and experience, so rely on your own research.',
    ],
    dos: ['Base your answer on research and responsibilities', 'Stay flexible and professional', 'Get final offers in writing'],
    donts: ['Accept the first number out of desperation without thinking', 'Lie about your current salary', 'Make pay your main motivation'],
  },
  {
    id: 'difficult', icon: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M15.39 4.39a1 1 0 0 0 1.68-.474 2.5 2.5 0 1 1 3.014 3.015 1 1 0 0 0-.474 1.68l1.683 1.682a2.414 2.414 0 0 1 0 3.414L19.61 15.39a1 1 0 0 1-1.68-.474 2.5 2.5 0 1 0-3.014 3.015 1 1 0 0 1 .474 1.68l-1.683 1.682a2.414 2.414 0 0 1-3.414 0L8.61 19.61a1 1 0 0 0-1.68.474 2.5 2.5 0 1 1-3.014-3.015 1 1 0 0 0 .474-1.68l-1.683-1.682a2.414 2.414 0 0 1 0-3.414L4.39 8.61a1 1 0 0 1 1.68.474 2.5 2.5 0 1 0 3.014-3.015 1 1 0 0 1-.474-1.68l1.683-1.682a2.414 2.414 0 0 1 3.414 0z"/></svg>', title: 'Handling difficult interview questions', tag: 'Technique',
    summary: 'Gaps in your CV, failures, being fired or tricky scenarios — the goal is honesty, brevity and a forward-looking close.',
    points: [
      'Pause before answering. It is fine to say: “That’s a good question — let me think for a moment.”',
      'For CV gaps: state the reason briefly (study, family, health, job search) and what you did to stay productive.',
      'For failures and mistakes: own them, explain the fix and the lesson.',
      'For “what would you do” scenarios: think aloud — clarify facts, consider people and rules, communicate, act, follow up.',
      'If you do not know a technical answer, say so honestly and explain how you would find out.',
    ],
    dos: ['Stay calm and honest', 'Keep explanations short', 'End positively'],
    donts: ['Make up answers', 'Become defensive', 'Overshare personal details'],
  },
  {
    id: 'etiquette', icon: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m11 17 2 2a1 1 0 1 0 3-3"/><path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4"/><path d="m21 3 1 11h-2"/><path d="M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3"/><path d="M3 4h8"/></svg>', title: 'Professional interview etiquette', tag: 'Etiquette',
    summary: 'First impressions start before you speak. Small professional habits make a big difference.',
    points: [
      'Arrive 10–15 minutes early. Plan transport and traffic, and keep the contact number of the person you are meeting.',
      'Dress one level more formal than the job’s daily dress code; clean, ironed and comfortable.',
      'Greet everyone politely — receptionists and security staff often share impressions.',
      'Switch your phone to silent. Keep eye contact, sit upright and listen without interrupting.',
      'Online interviews: test your connection and device, choose a quiet, well-lit space, and join a few minutes early.',
      'Bring copies of your CV, certificates and a pen and notebook.',
    ],
    dos: ['Be punctual', 'Be polite to everyone', 'Thank the panel at the end'],
    donts: ['Arrive late without notice', 'Check your phone', 'Speak negatively about anyone'],
  },
  {
    id: 'ask', icon: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M9 9.5a3 2.5 0 0 1 6 0c0 2-2 2-3 3.5"/><path d="M12 17h.01"/></svg>', title: 'Questions to ask employers', tag: 'Foundations',
    summary: 'Asking good questions shows genuine interest and helps you decide if the job is right for you.',
    points: [
      'What would success look like in this role after three or six months?',
      'What are the biggest challenges facing the team right now?',
      'How does the team work together, and who would I work with most closely?',
      'What training or development opportunities are available?',
      'What are the next steps in the recruitment process, and when can I expect to hear back?',
    ],
    dos: ['Prepare 3–5 questions and ask 2–3', 'Ask about the work itself', 'Listen to the answers'],
    donts: ['Say you have no questions', 'Lead with leave and pay', 'Ask what is already on their website'],
  },
  {
    id: 'mistakes', icon: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>', title: 'Common interview mistakes and how to avoid them', tag: 'Technique',
    summary: 'Most rejections come from avoidable mistakes rather than lack of ability.',
    points: [
      'Not researching the employer → spend 30 minutes on their website, social media and the job advert.',
      'Vague answers with no examples → prepare STAR stories with real results.',
      'Talking too long → aim for 1–2 minutes, then check if they want more detail.',
      'Negativity about past employers → focus on what you learned and what you want next.',
      'Not matching your answers to the job → refer to the job requirements in your answers.',
      'Forgetting to follow up → send a short thank-you message within 24 hours.',
    ],
    dos: ['Practise with someone or with the GamHub simulator', 'Record yourself and listen back'],
    donts: ['“Wing it”', 'Exaggerate or invent experience'],
  },
  {
    id: 'prepost', icon: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/></svg>', title: 'Pre-interview and post-interview preparation', tag: 'Planning',
    summary: 'A simple checklist before and after the interview keeps you calm and helps you stand out.',
    points: [
      'Day before: re-read the job advert and your CV, prepare your stories, plan transport, prepare clothes and documents.',
      'Day of: eat, arrive early, review your three key messages and the questions you will ask.',
      'Right after: note the questions you were asked and how you answered — this improves your next interview.',
      'Within 24 hours: send a brief thank-you email reaffirming your interest.',
      'If you are not selected: politely ask for feedback, record lessons and keep applying.',
    ],
    dos: ['Keep an interview log', 'Follow up politely', 'Treat every interview as practice'],
    donts: ['Chase the employer daily', 'Stop applying while waiting for one result'],
    checklist: ['Job advert re-read', 'CV and certificates printed', 'Transport planned', 'Outfit ready', '3 STAR stories prepared', '3 questions for the employer', 'Thank-you message drafted'],
  },
];
