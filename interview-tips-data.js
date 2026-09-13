/* ============================================================
   INTERVIEW TIPS — TikTok-style quiz experience — DATA
   interview-tips-data.js

   Pure config, nothing else — mirrors the CG_CAREERS/CG_QUESTIONS
   split used by career-guide-data.js. The stateful engine lives in
   interview-tips.js. Load order in index.html: this file, then
   interview-tips.js, both after script.js (the engine calls
   toast()/escHtml() from script.js).

   Each tip's shape matches the standalone prototype exactly:
     type          — kept so a future "cv" series can be swapped in
                     without restructuring this array
     title         — shown in the progress badge's type-tag
     prompt        — the hook-stage question
     mistake       — { text?, image?, imageAlt? } — box "A"
     approach      — { text?, image?, imageAlt? } — box "B" (the
                     one spotlighted when the timer hits zero)
     whyItWorks    — { text, source?, readTime? }
     readTime      — ms the two-box stage holds if it has text
                     (falls back to IT_DEFAULT_TEXT_READ_TIME)
     imageReadTime — ms the two-box stage holds if it has an image
                     (falls back to IT_DEFAULT_IMAGE_READ_TIME)
     hookReadTime  — ms the hook stage holds (falls back to
                     IT_DEFAULT_HOOK_READ_TIME)

   A box with both text and an image holds for whichever of
   readTime/imageReadTime is longer (see itGetContentStageDuration
   in interview-tips.js).
   ============================================================ */

// How many tips make up one playthrough, picked at random each
// time the feature opens (see itBuildSession() in interview-tips.js).
// Kept as a named constant since the tip pool is expected to grow
// past 20 entries — change this one number to tune session length,
// nothing else needs to change.
const IT_SESSION_LENGTH = 6;

const IT_DEFAULT_HOOK_READ_TIME = 3000;
const IT_DEFAULT_TEXT_READ_TIME = 4500;
const IT_DEFAULT_IMAGE_READ_TIME = 4500;
const IT_DEFAULT_WHY_READ_TIME = 8000;

const IT_TIPS = [
  {
    type: 'interview',
    title: 'INTERVIEW TIP #1',
    prompt: 'Which candidate gets remembered?',
    mistake: {
      text: 'Walking in without knowing what the company actually does.'
    },
    approach: {
      text: 'Knowing the company\u2019s mission, recent news, and the role inside out.'
    },
    whyItWorks: {
      text: 'Candidates who can speak knowledgeably about a company are consistently rated more prepared and more hirable by recruiters.',
      source: 'LinkedIn Talent Solutions',
      readTime: 9000
    },
    readTime: 6000
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #2',
    prompt: 'Which answer actually proves your skill?',
    mistake: {
      text: '\u201cI\u2019m a hard worker and a team player.\u201d'
    },
    approach: {
      text: '\u201cWhen our project fell behind (Situation), I reorganised the schedule (Action) and we delivered 3 days early (Result).\u201d',
      image: 'https://picsum.photos/seed/gamhub-interview-star/800/450',
      imageAlt: 'Example of a STAR-method interview answer structure'
    },
    whyItWorks: {
      text: 'The STAR method \u2014 Situation, Task, Action, Result \u2014 gives interviewers real evidence of your skills instead of a general claim.',
      source: 'University Career Services, STAR Method Guidance',
      readTime: 9000
    },
    readTime: 5500,
    imageReadTime: 4000
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #3',
    prompt: 'Which answer to \u201cwhat\u2019s your weakness\u201d lands better?',
    mistake: {
      image: 'https://picsum.photos/seed/gamhub-interview-deflect/800/450',
      imageAlt: 'A candidate deflecting the weakness question'
    },
    approach: {
      image: 'https://picsum.photos/seed/gamhub-interview-selfaware/800/450',
      imageAlt: 'A candidate naming a real weakness alongside how they manage it'
    },
    whyItWorks: {
      text: 'Interviewers use this question to gauge self-awareness \u2014 a specific weakness paired with a concrete fix reads as far more credible than a deflection.',
      source: 'Society for Human Resource Management (SHRM)',
      readTime: 9000
    },
    imageReadTime: 4500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #4',
    prompt: 'Who gets the better offer?',
    mistake: {
      text: 'Blurting out a number the moment they ask.'
    },
    approach: {
      text: 'Asking for the budgeted range first, then negotiating within it.',
      image: 'assets/images/interview-salary-example.jpg',
      imageAlt: 'Example of asking for the budgeted salary range before negotiating'
    },
    whyItWorks: {
      text: 'Job seekers who understand the market range before negotiating tend to secure stronger final offers.',
      source: 'Glassdoor Salary Research',
      readTime: 8000
    },
    readTime: 6000,
    imageReadTime: 4000
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #5',
    prompt: 'Who looks like they actually want the job?',
    mistake: {
      text: 'Showing up right at the exact start time \u2014 or a few minutes late.'
    },
    approach: {
      text: 'Arriving 10\u201315 minutes early, giving yourself time to settle and read the room.'
    },
    whyItWorks: {
      text: 'Early arrival signals reliability before you\u2019ve said a word, while lateness is one of the fastest ways to lose an offer regardless of how the answers go.',
      source: 'CareerBuilder Hiring Survey',
      readTime: 8000
    },
    readTime: 5000
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #6',
    prompt: 'Whose closing moment leaves a mark?',
    mistake: {
      text: '\u201cNo, I think you\u2019ve covered everything.\u201d'
    },
    approach: {
      text: '\u201cWhat does success look like in this role after the first 90 days?\u201d'
    },
    whyItWorks: {
      text: 'Having thoughtful questions ready shows genuine interest and turns the interview\u2019s final minutes into another chance to stand out, not a formality.',
      source: 'Harvard Business Review',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #7',
    prompt: 'Which body language reads as confident?',
    mistake: {
      image: 'https://picsum.photos/seed/gamhub-interview-slouch/800/450',
      imageAlt: 'A candidate slouched with arms crossed avoiding eye contact'
    },
    approach: {
      image: 'https://picsum.photos/seed/gamhub-interview-posture/800/450',
      imageAlt: 'A candidate sitting upright with open posture and eye contact'
    },
    whyItWorks: {
      text: 'Open posture, steady eye contact, and a firm handshake are consistently linked to higher perceived competence in interview settings.',
      source: 'Journal of Nonverbal Behavior',
      readTime: 8500
    },
    imageReadTime: 4500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #8',
    prompt: 'Which answer about leaving a job builds trust?',
    mistake: {
      text: '\u201cMy old boss was terrible and the company was a mess.\u201d'
    },
    approach: {
      text: '\u201cI\u2019m looking for more room to grow and take on responsibility, which this role offers.\u201d'
    },
    whyItWorks: {
      text: 'Framing a departure around forward-looking growth, rather than criticizing a past employer, comes across as more professional and lowers red flags for hiring managers.',
      source: 'Society for Human Resource Management (SHRM)',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #9',
    prompt: 'Whose video call actually looks ready?',
    mistake: {
      image: 'https://picsum.photos/seed/gamhub-interview-badcall/800/450',
      imageAlt: 'A candidate on a video call with poor lighting and a messy background'
    },
    approach: {
      image: 'https://picsum.photos/seed/gamhub-interview-goodcall/800/450',
      imageAlt: 'A candidate on a video call with good lighting, framing, and a tidy background'
    },
    whyItWorks: {
      text: 'Good lighting, a stable connection, and a tidy background remove distractions so interviewers focus on your answers instead of your setup.',
      source: 'Indeed Career Guide',
      readTime: 8000
    },
    imageReadTime: 4500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #10',
    prompt: 'Which explanation of a career gap lands better?',
    mistake: {
      text: 'Rushing past it or apologising repeatedly for the gap.'
    },
    approach: {
      text: '\u201cI took that time to care for family and completed an online certification \u2014 here\u2019s what I learned.\u201d'
    },
    whyItWorks: {
      text: 'A brief, honest explanation paired with what you did during the time reassures employers far more than an apology or an evasive non-answer.',
      source: 'LinkedIn Talent Solutions',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #11',
    prompt: 'Who handles a technical question better?',
    mistake: {
      text: 'Freezing up or guessing silently until an answer appears.'
    },
    approach: {
      text: 'Thinking out loud: \u201cLet me walk through how I\u2019d approach this\u2026\u201d'
    },
    whyItWorks: {
      text: 'Interviewers evaluating technical or problem-solving questions are often grading the reasoning process, not just the final answer, so narrating your thinking works in your favor.',
      source: 'Google Interview Guide',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #12',
    prompt: 'Whose follow-up gets remembered?',
    mistake: {
      text: 'Sending nothing after the interview and just waiting.'
    },
    approach: {
      text: 'A short thank-you email within 24 hours, referencing something specific from the conversation.'
    },
    whyItWorks: {
      text: 'A prompt, specific thank-you note keeps you top of mind and is viewed favourably by a majority of hiring managers when deciding between similar candidates.',
      source: 'CareerBuilder Hiring Survey',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #13',
    prompt: 'Which outfit choice actually helps?',
    mistake: {
      image: 'https://picsum.photos/seed/gamhub-interview-casual/800/450',
      imageAlt: 'A candidate dressed too casually for the interview setting'
    },
    approach: {
      image: 'https://picsum.photos/seed/gamhub-interview-dressed/800/450',
      imageAlt: 'A candidate dressed one notch above the company\u2019s everyday dress code'
    },
    whyItWorks: {
      text: 'Dressing one level above the company\u2019s everyday norm signals effort and respect for the process without looking out of place.',
      source: 'Indeed Career Guide',
      readTime: 8000
    },
    imageReadTime: 4500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #14',
    prompt: 'Who comes across as more self-aware under pressure?',
    mistake: {
      text: 'Insisting nothing ever goes wrong and no mistake comes to mind.'
    },
    approach: {
      text: '\u201cHere\u2019s a mistake I made, what it taught me, and how I changed my approach afterward.\u201d'
    },
    whyItWorks: {
      text: 'Owning a real mistake and describing the lesson learned demonstrates maturity and accountability \u2014 qualities interviewers actively screen for.',
      source: 'Harvard Business Review',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #15',
    prompt: 'Which candidate handles a panel interview better?',
    mistake: {
      text: 'Answering only to the person who asked the question.'
    },
    approach: {
      text: 'Making eye contact with the whole panel while answering, returning focus to the asker at the end.'
    },
    whyItWorks: {
      text: 'Engaging every panel member \u2014 not just the one who spoke \u2014 helps you build rapport with the whole room, since each person often has an equal vote in the decision.',
      source: 'Society for Human Resource Management (SHRM)',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #16',
    prompt: 'Whose research goes deep enough?',
    mistake: {
      text: 'Skimming the homepage five minutes before the call.'
    },
    approach: {
      text: 'Reading recent news, checking the interviewer\u2019s profile, and noting the team\u2019s recent projects.'
    },
    whyItWorks: {
      text: 'Researching the specific interviewer and team \u2014 not just the company in general \u2014 lets you ask sharper questions and stand out from candidates who only did surface-level prep.',
      source: 'LinkedIn Talent Solutions',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #17',
    prompt: 'Which nervous moment recovers better?',
    mistake: {
      text: 'Apologising repeatedly for a shaky voice or a pause.'
    },
    approach: {
      text: 'Taking a breath, pausing briefly, then continuing calmly.'
    },
    whyItWorks: {
      text: 'A short, composed pause reads as thoughtful, while over-apologising for nerves draws more attention to them and can undercut an otherwise strong answer.',
      source: 'American Psychological Association',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #18',
    prompt: 'Which reply about a tight deadline is stronger?',
    mistake: {
      text: '\u201cI just worked really hard and got it done.\u201d'
    },
    approach: {
      text: '\u201cI prioritised tasks, flagged the risk early to my manager, and delivered the core deliverable on time.\u201d'
    },
    whyItWorks: {
      text: 'A concrete process \u2014 prioritising, communicating risk early, and hitting the core goal \u2014 shows judgment under pressure far more than a vague claim of effort.',
      source: 'Harvard Business Review',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #19',
    prompt: 'Whose reference list helps more?',
    mistake: {
      text: 'Listing references without telling them the interview is happening.'
    },
    approach: {
      text: 'Giving references a heads-up and a quick summary of the role beforehand.'
    },
    whyItWorks: {
      text: 'A reference who knows the role in advance can speak to it specifically, which comes across as far more credible than a caught-off-guard, generic reply.',
      source: 'Indeed Career Guide',
      readTime: 8000
    },
    readTime: 5000
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #20',
    prompt: 'Which candidate seems more genuinely interested?',
    mistake: {
      text: 'Ending the call with a flat \u201cok, thanks, bye.\u201d'
    },
    approach: {
      text: '\u201cThank you for your time \u2014 I\u2019m even more excited about this role after hearing about the team\u2019s projects.\u201d'
    },
    whyItWorks: {
      text: 'Closing with genuine enthusiasm and a specific reference to the conversation reinforces interest and leaves a stronger final impression than a generic sign-off.',
      source: 'CareerBuilder Hiring Survey',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #21',
    prompt: 'Whose "tell me about yourself" actually works?',
    mistake: {
      text: 'Reciting the whole resume chronologically, birth to present.'
    },
    approach: {
      text: 'A tight present\u2192past\u2192future pitch: what you do now, the experience that led here, why this role is next.'
    },
    whyItWorks: {
      text: 'A short, structured pitch keeps the interviewer\u2019s attention and frames your whole background around the role, instead of leaving them to connect the dots themselves.',
      source: 'Harvard Business Review',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #22',
    prompt: 'Which achievement lands harder?',
    mistake: {
      text: '\u201cI helped improve the sales process.\u201d'
    },
    approach: {
      text: '\u201cI redesigned the sales process, cutting the sales cycle from 40 days to 27.\u201d'
    },
    whyItWorks: {
      text: 'Quantified results give interviewers something concrete to compare against other candidates, while vague claims are hard to weigh or remember.',
      source: 'LinkedIn Talent Solutions',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #23',
    prompt: 'Which question about culture goes further?',
    mistake: {
      text: '\u201cWhat\u2019s the culture like here?\u201d'
    },
    approach: {
      text: '\u201cCan you tell me about a time the team disagreed on a decision and how it got resolved?\u201d'
    },
    whyItWorks: {
      text: 'Asking for a specific example instead of a general impression usually gets a far more honest, useful answer about how the team actually operates.',
      source: 'Indeed Career Guide',
      readTime: 8000
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #24',
    prompt: 'Who handles an inappropriate question better?',
    mistake: {
      text: 'Answering a question about age, marital status, or plans to have kids directly.'
    },
    approach: {
      text: '\u201cI want to make sure I understand \u2014 can you tell me how that relates to the role?\u201d'
    },
    whyItWorks: {
      text: 'Redirecting to the job-related intent behind an inappropriate question protects you legally and professionally without turning the interview confrontational.',
      source: 'Society for Human Resource Management (SHRM)',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #25',
    prompt: 'Whose application actually gets read?',
    mistake: {
      image: 'https://picsum.photos/seed/gamhub-interview-genericapp/800/450',
      imageAlt: 'A generic application ignoring a specific instruction in the job posting'
    },
    approach: {
      image: 'https://picsum.photos/seed/gamhub-interview-followed/800/450',
      imageAlt: 'An application that followed a specific hidden instruction in the job posting'
    },
    whyItWorks: {
      text: 'Some postings bury a small instruction on purpose to filter out applicants who skim \u2014 following it is a quick, low-effort way to signal real attention to detail.',
      source: 'Society for Human Resource Management (SHRM)',
      readTime: 8500
    },
    imageReadTime: 4500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #26',
    prompt: 'Whose portfolio walkthrough works better?',
    mistake: {
      text: 'Clicking through screens silently, waiting to be asked questions.'
    },
    approach: {
      text: 'Narrating the problem, the decision, and the impact for each project as you go.'
    },
    whyItWorks: {
      text: 'Walking through your reasoning turns a portfolio review into a conversation about your judgment, not just a slideshow of finished work.',
      source: 'Google Interview Guide',
      readTime: 8000
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #27',
    prompt: 'Who stands out in a group interview?',
    mistake: {
      text: 'Staying quiet the whole time to avoid seeming pushy.'
    },
    approach: {
      text: 'Contributing clearly at natural points and building on what others said by name.'
    },
    whyItWorks: {
      text: 'Group formats are often used to see how you collaborate \u2014 staying silent removes any evidence of that, while acknowledging others\u2019 points shows you listen as well as speak.',
      source: 'CareerBuilder Hiring Survey',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #28',
    prompt: 'Which answer to "aren\u2019t you overqualified?" works better?',
    mistake: {
      text: '\u201cI just need a job right now.\u201d'
    },
    approach: {
      text: '\u201cI\u2019m looking for less overhead and more hands-on work, which is exactly what this role offers.\u201d'
    },
    whyItWorks: {
      text: 'Reframing seniority as a deliberate choice addresses the hiring manager\u2019s real worry \u2014 that you\u2019ll leave the moment something \u201cbetter\u201d comes along.',
      source: 'Indeed Career Guide',
      readTime: 8000
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #29',
    prompt: 'Who protects their negotiating position better?',
    mistake: {
      text: 'Volunteering your exact current salary the moment it\u2019s asked.'
    },
    approach: {
      text: '\u201cI\u2019d rather focus on the value I\u2019d bring \u2014 what\u2019s the range budgeted for this role?\u201d'
    },
    whyItWorks: {
      text: 'Anchoring the conversation to the role\u2019s budget instead of your past pay keeps your next offer from being capped by an old number.',
      source: 'Glassdoor Salary Research',
      readTime: 8000
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #30',
    prompt: 'Whose story stays straight across rounds?',
    mistake: {
      text: 'Giving a different answer to each interviewer to try to impress them all.'
    },
    approach: {
      text: 'Keeping key facts and examples consistent, adjusting only the emphasis for each interviewer\u2019s focus.'
    },
    whyItWorks: {
      text: 'Interviewers often compare notes afterward \u2014 inconsistent stories raise doubts about honesty even when each individual answer sounded fine.',
      source: 'Society for Human Resource Management (SHRM)',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #31',
    prompt: 'Whose phone screen goes better?',
    mistake: {
      text: 'Treating it as casual since there\u2019s no camera.'
    },
    approach: {
      text: 'Standing up, using notes, and speaking with the same energy as an in-person interview.'
    },
    whyItWorks: {
      text: 'Voice carries more of your energy than you\u2019d expect on a call with no visuals \u2014 standing and staying animated noticeably changes how engaged you sound.',
      source: 'Indeed Career Guide',
      readTime: 8000
    },
    readTime: 5000
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #32',
    prompt: 'Whose LinkedIn helps them more?',
    mistake: {
      image: 'https://picsum.photos/seed/gamhub-interview-oldprofile/800/450',
      imageAlt: 'An outdated LinkedIn profile with an old job title and no recent activity'
    },
    approach: {
      image: 'https://picsum.photos/seed/gamhub-interview-freshprofile/800/450',
      imageAlt: 'An updated LinkedIn profile matching the resume with recent activity'
    },
    whyItWorks: {
      text: 'Interviewers frequently check LinkedIn before or after meeting you \u2014 a profile that matches your resume and shows recent activity reinforces the story you told in the room.',
      source: 'LinkedIn Talent Solutions',
      readTime: 8500
    },
    imageReadTime: 4500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #33',
    prompt: 'Which closing question about process is more useful?',
    mistake: {
      text: '\u201cSo\u2026 will I hear back?\u201d'
    },
    approach: {
      text: '\u201cWhat are the next steps, and what\u2019s the expected timeline for a decision?\u201d'
    },
    whyItWorks: {
      text: 'Asking directly for a timeline gets you a clear answer to plan around, instead of leaving you guessing whether to follow up or how long to wait.',
      source: 'CareerBuilder Hiring Survey',
      readTime: 8000
    },
    readTime: 5000
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #34',
    prompt: 'Whose interview goes uninterrupted?',
    mistake: {
      image: 'https://picsum.photos/seed/gamhub-interview-phonebuzz/800/450',
      imageAlt: 'A phone buzzing on the table during an interview, distracting the candidate'
    },
    approach: {
      image: 'https://picsum.photos/seed/gamhub-interview-phoneaway/800/450',
      imageAlt: 'A phone switched off and put away before the interview begins'
    },
    whyItWorks: {
      text: 'A single buzz or glance at a phone can break your focus and signal divided attention \u2014 switching it off beforehand removes the temptation entirely.',
      source: 'Society for Human Resource Management (SHRM)',
      readTime: 8000
    },
    imageReadTime: 4000
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #35',
    prompt: 'Whose practice actually pays off?',
    mistake: {
      text: 'Memorising word-for-word scripts for every likely question.'
    },
    approach: {
      text: 'Practising out loud with key points as anchors, letting the exact wording vary each time.'
    },
    whyItWorks: {
      text: 'Memorised scripts tend to sound stiff and fall apart the moment a question is phrased differently, while anchor points let you sound natural while staying on message.',
      source: 'Harvard Business Review',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #36',
    prompt: 'Whose industry-switch story is more convincing?',
    mistake: {
      text: '\u201cI\u2019m just tired of my current field.\u201d'
    },
    approach: {
      text: '\u201cHere\u2019s the specific skill from my old field, and here\u2019s why it transfers directly to this one.\u201d'
    },
    whyItWorks: {
      text: 'Naming a concrete transferable skill gives the interviewer a reason to trust the switch, where a vague complaint about the old field raises more questions than it answers.',
      source: 'LinkedIn Talent Solutions',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #37',
    prompt: 'Whose conflict story is safer to tell?',
    mistake: {
      text: '\u201cThey were just difficult to work with, honestly.\u201d'
    },
    approach: {
      text: '\u201cWe disagreed on approach, so I set up time to align on the goal first \u2014 that solved most of it.\u201d'
    },
    whyItWorks: {
      text: 'Framing conflict around a resolved process, rather than blaming a person, shows maturity and keeps the focus on how you handle friction, not who was at fault.',
      source: 'Society for Human Resource Management (SHRM)',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #38',
    prompt: 'Whose remote-work answer builds more confidence?',
    mistake: {
      text: '\u201cI can just work whenever, it doesn\u2019t really matter.\u201d'
    },
    approach: {
      text: '\u201cHere\u2019s how I structure my day, stay visible to the team, and handle time-zone overlap.\u201d'
    },
    whyItWorks: {
      text: 'A specific routine reassures a hiring manager you\u2019ll stay productive and reachable, addressing the main worry behind remote-work questions.',
      source: 'Indeed Career Guide',
      readTime: 8000
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #39',
    prompt: 'Whose current job stays protected?',
    mistake: {
      text: 'Interviewing on a visible company laptop or during hours your manager can see.'
    },
    approach: {
      text: 'Using personal devices, private accounts, and scheduling around your current job\u2019s hours.'
    },
    whyItWorks: {
      text: 'Keeping a job search separate from your current employer\u2019s devices and schedule protects you if the search doesn\u2019t work out and you need to stay in your current role.',
      source: 'CareerBuilder Hiring Survey',
      readTime: 8000
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #40',
    prompt: 'Whose camera setup looks more confident?',
    mistake: {
      image: 'https://picsum.photos/seed/gamhub-interview-lowcam/800/450',
      imageAlt: 'A candidate on a video call with the camera angled up from below'
    },
    approach: {
      image: 'https://picsum.photos/seed/gamhub-interview-eyecam/800/450',
      imageAlt: 'A candidate on a video call with the camera at eye level'
    },
    whyItWorks: {
      text: 'A camera positioned at eye level creates the closest approximation of real eye contact, which reads as more engaged than an angle looking up or down at you.',
      source: 'Journal of Nonverbal Behavior',
      readTime: 8000
    },
    imageReadTime: 4000
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #41',
    prompt: 'Whose answer to "why should we hire you" works?',
    mistake: {
      text: '\u201cI really need this job and I\u2019ll work hard.\u201d'
    },
    approach: {
      text: '\u201cHere\u2019s the specific gap on your team, and here\u2019s the experience I have that closes it.\u201d'
    },
    whyItWorks: {
      text: 'Tying your pitch to a specific need on the team gives the interviewer a concrete reason to choose you over another candidate, rather than a general statement of effort.',
      source: 'Harvard Business Review',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #42',
    prompt: 'Who handles a curveball question better?',
    mistake: {
      text: 'Panicking or bluffing an answer that doesn\u2019t make sense.'
    },
    approach: {
      text: '\u201cThat\u2019s not something I\u2019ve dealt with directly \u2014 here\u2019s how I\u2019d think through it.\u201d'
    },
    whyItWorks: {
      text: 'Admitting unfamiliarity and then reasoning through the problem shows honesty and problem-solving at once, which usually lands better than a shaky guess.',
      source: 'Google Interview Guide',
      readTime: 8000
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #43',
    prompt: 'Whose follow-up after silence works better?',
    mistake: {
      text: 'Emailing every single day asking if there\u2019s an update.'
    },
    approach: {
      text: 'One polite check-in about a week after the stated timeline passes.'
    },
    whyItWorks: {
      text: 'A single, well-timed follow-up shows continued interest without becoming a pressure tactic, which hiring managers tend to respond to better than repeated messages.',
      source: 'Indeed Career Guide',
      readTime: 8000
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #44',
    prompt: 'Whose offer decline keeps the door open?',
    mistake: {
      text: 'Going silent and never responding to the offer.'
    },
    approach: {
      text: 'A brief, gracious email declining and thanking them for their time.'
    },
    whyItWorks: {
      text: 'A short, courteous decline keeps the relationship intact for future roles, while ghosting can burn a bridge in industries where recruiters compare notes.',
      source: 'CareerBuilder Hiring Survey',
      readTime: 8000
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #45',
    prompt: 'Whose start-date ask goes over better?',
    mistake: {
      text: '\u201cI can start tomorrow if you want, whatever works.\u201d'
    },
    approach: {
      text: '\u201cI\u2019d like two weeks to wrap up my current role properly \u2014 does that work for you?\u201d'
    },
    whyItWorks: {
      text: 'Asking for a reasonable transition period signals professionalism and hints at how you\u2019ll eventually leave this employer too \u2014 with proper notice.',
      source: 'Glassdoor Salary Research',
      readTime: 8000
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #46',
    prompt: 'Whose whiteboard round goes smoother?',
    mistake: {
      text: 'Jumping straight to a solution without clarifying the problem.'
    },
    approach: {
      text: 'Asking clarifying questions first, then stating assumptions before solving.'
    },
    whyItWorks: {
      text: 'Clarifying the problem before solving it mirrors how real work actually happens and prevents you from confidently answering the wrong question.',
      source: 'Google Interview Guide',
      readTime: 8000
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #47',
    prompt: 'Whose "why were you let go" answer is safer?',
    mistake: {
      text: 'Getting defensive or badmouthing the company that let you go.'
    },
    approach: {
      text: '\u201cThe team restructured and my role was eliminated \u2014 here\u2019s what I\u2019ve done since.\u201d'
    },
    whyItWorks: {
      text: 'A factual, brief explanation followed by what you did next keeps the focus on your resilience rather than inviting doubts about performance.',
      source: 'Society for Human Resource Management (SHRM)',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #48',
    prompt: 'Whose confidence reads better?',
    mistake: {
      text: '\u201cHonestly, I\u2019m the best candidate you\u2019ll find for this.\u201d'
    },
    approach: {
      text: '\u201cI\u2019m confident in these specific strengths \u2014 I\u2019ll let you decide how they fit what you need.\u201d'
    },
    whyItWorks: {
      text: 'Backing confidence with specifics and leaving the final judgment to the interviewer reads as self-assured, while absolute claims can come across as overconfident.',
      source: 'Harvard Business Review',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #49',
    prompt: 'Whose prep goes one step further?',
    mistake: {
      text: 'Only reading the company\u2019s About page.'
    },
    approach: {
      text: 'Looking up the interviewer\u2019s own talks, posts, or projects beforehand.'
    },
    whyItWorks: {
      text: 'Referencing something specific the interviewer has said or built shows a level of preparation that goes beyond the standard company research most candidates do.',
      source: 'LinkedIn Talent Solutions',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #50',
    prompt: 'Whose notes help them more afterward?',
    mistake: {
      text: 'Relying on memory to recall details from each interview.'
    },
    approach: {
      image: 'https://picsum.photos/seed/gamhub-interview-notebook/800/450',
      imageAlt: 'A candidate jotting brief notes in a notebook during the interview'
    },
    whyItWorks: {
      text: 'Jotting a few key points during the interview makes your thank-you note and any follow-up far more specific than trying to remember details later.',
      source: 'Indeed Career Guide',
      readTime: 8000
    },
    imageReadTime: 4000
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #51',
    prompt: 'Whose passion for the field sounds more real?',
    mistake: {
      text: '\u201cI\u2019ve always been passionate about this industry.\u201d'
    },
    approach: {
      text: '\u201cHere\u2019s the specific project that got me into this field, and what I did next because of it.\u201d'
    },
    whyItWorks: {
      text: 'A concrete story behind an interest is far more convincing than the word \u201cpassionate\u201d on its own, which interviewers hear from nearly every candidate.',
      source: 'Harvard Business Review',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #52',
    prompt: 'Whose values answer is more convincing?',
    mistake: {
      text: 'Repeating the company\u2019s stated values back to them word for word.'
    },
    approach: {
      text: '\u201cHere\u2019s a time I made a decision that reflects that same value, before I even knew you had it.\u201d'
    },
    whyItWorks: {
      text: 'Showing a value in action through a past decision is more credible than reciting the company\u2019s own language back at them.',
      source: 'Society for Human Resource Management (SHRM)',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #53',
    prompt: 'Whose printed resume helps in the room?',
    mistake: {
      text: 'Assuming everyone in the room already has your resume open.'
    },
    approach: {
      image: 'https://picsum.photos/seed/gamhub-interview-printedresume/800/450',
      imageAlt: 'A candidate handing over a printed copy of their resume in an interview'
    },
    whyItWorks: {
      text: 'Bringing a few printed copies covers you when someone in the room hasn\u2019t seen your resume yet, and it\u2019s a small gesture that reads as prepared.',
      source: 'CareerBuilder Hiring Survey',
      readTime: 8000
    },
    imageReadTime: 4000
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #54',
    prompt: 'Whose recruiter-sourced application explains itself better?',
    mistake: {
      text: 'Staying vague about how you found the role or who reached out.'
    },
    approach: {
      text: '\u201cI was contacted by your recruiter about this opening \u2014 happy to share how that conversation went.\u201d'
    },
    whyItWorks: {
      text: 'Being upfront about the recruiter relationship avoids any confusion later in the process and shows there\u2019s nothing to hide about how you arrived at the role.',
      source: 'Indeed Career Guide',
      readTime: 8000
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #55',
    prompt: 'Whose startup-interview answer reads better?',
    mistake: {
      text: 'Talking only about process, structure, and defined career ladders.'
    },
    approach: {
      text: '\u201cI\u2019m comfortable with ambiguity and enjoy building the process as we go, not just following one.\u201d'
    },
    whyItWorks: {
      text: 'Startups are usually screening for comfort with ambiguity \u2014 emphasising a need for structure can read as a mismatch even if the rest of your answers are strong.',
      source: 'LinkedIn Talent Solutions',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #56',
    prompt: 'Whose reaction to a long silence works better?',
    mistake: {
      text: 'Rushing to fill the silence with extra, unplanned detail.'
    },
    approach: {
      text: 'Staying calm, adding one more short point only if it\u2019s genuinely useful.'
    },
    whyItWorks: {
      text: 'Interviewers sometimes leave a pause on purpose to see how you handle it \u2014 rambling to fill silence often waters down an answer that was already complete.',
      source: 'Harvard Business Review',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #57',
    prompt: 'Whose answer handles a disagreeing panel better?',
    mistake: {
      text: 'Picking a side when two interviewers push back on each other.'
    },
    approach: {
      text: '\u201cBoth points make sense to me \u2014 here\u2019s how I\u2019d weigh them in practice.\u201d'
    },
    whyItWorks: {
      text: 'Staying neutral and offering a practical synthesis avoids you accidentally siding against someone on the panel who has a vote in the hiring decision.',
      source: 'Society for Human Resource Management (SHRM)',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #58',
    prompt: 'Whose portfolio link makes a stronger first impression?',
    mistake: {
      text: 'Mentioning a portfolio exists without sharing it until asked.'
    },
    approach: {
      text: 'Sending the portfolio link ahead of the interview so it can be reviewed before the conversation.'
    },
    whyItWorks: {
      text: 'Sharing work in advance lets the interview focus on discussion and follow-up questions rather than spending shared time just clicking through a link for the first time.',
      source: 'Google Interview Guide',
      readTime: 8000
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #59',
    prompt: 'Whose answer about ambition reads better to a hiring manager?',
    mistake: {
      text: '\u201cHonestly I don\u2019t really have a five-year plan.\u201d'
    },
    approach: {
      text: '\u201cIn a few years I\u2019d like to be leading a small team, and this role builds directly toward that.\u201d'
    },
    whyItWorks: {
      text: 'A clear, role-relevant direction reassures hiring managers you\u2019re thinking beyond the immediate job, without needing an overly rigid or unrealistic plan.',
      source: 'LinkedIn Talent Solutions',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #60',
    prompt: 'Whose last impression sticks?',
    mistake: {
      text: 'Leaving right after the interview without any final note.'
    },
    approach: {
      text: 'A warm handshake, a genuine thank-you, and a short recap of why you\u2019re excited about the role.'
    },
    whyItWorks: {
      text: 'The last few seconds of an interview are remembered disproportionately well \u2014 a warm, specific close leaves a stronger impression than simply walking out.',
      source: 'CareerBuilder Hiring Survey',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #61',
    prompt: 'Whose answer about a missed promotion is more convincing?',
    mistake: {
      text: '\u201cI should have gotten it, honestly, it wasn\u2019t fair.\u201d'
    },
    approach: {
      text: '\u201cI asked for specific feedback on the gap, worked on it, and I\u2019m ready to take that step here.\u201d'
    },
    whyItWorks: {
      text: 'Showing you sought feedback and acted on it reframes a setback as growth, while dwelling on unfairness raises doubts about how you handle disappointment.',
      source: 'Harvard Business Review',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #62',
    prompt: 'Whose explanation of a low GPA lands better?',
    mistake: {
      text: 'Avoiding the topic and hoping it doesn\u2019t come up.'
    },
    approach: {
      text: '\u201cI was working 25 hours a week through school \u2014 here\u2019s what that taught me about managing time.\u201d'
    },
    whyItWorks: {
      text: 'Giving context turns a number that looks weak on paper into evidence of a real skill \u2014 balancing competing demands \u2014 that most transcripts can\u2019t show.',
      source: 'Indeed Career Guide',
      readTime: 8000
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #63',
    prompt: 'Whose internship-to-full-time pitch is stronger?',
    mistake: {
      text: '\u201cI already know the job, I did it as an intern.\u201d'
    },
    approach: {
      text: '\u201cHere\u2019s a specific project from my internship and the outcome it had for the team.\u201d'
    },
    whyItWorks: {
      text: 'A concrete internship outcome gives the interviewer real evidence of impact, rather than just a claim of familiarity with the day-to-day.',
      source: 'LinkedIn Talent Solutions',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #64',
    prompt: 'Whose case for switching fields without a degree in it works?',
    mistake: {
      text: '\u201cI don\u2019t have the degree, but I really want to try this.\u201d'
    },
    approach: {
      text: '\u201cHere\u2019s the project I built and the course I completed to close that exact gap myself.\u201d'
    },
    whyItWorks: {
      text: 'Showing self-directed proof of skill \u2014 a project, a course, a portfolio piece \u2014 does more to reassure a hiring manager than simply expressing enthusiasm for the switch.',
      source: 'Indeed Career Guide',
      readTime: 8000
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #65',
    prompt: 'Whose "tell me about a failure" answer works better?',
    mistake: {
      text: '\u201cI can\u2019t really think of one, I try not to fail.\u201d'
    },
    approach: {
      text: '\u201cHere\u2019s a project that missed its goal, what caused it, and what I changed afterward.\u201d'
    },
    whyItWorks: {
      text: 'A real failure with a clear lesson demonstrates self-awareness, while claiming no failures at all reads as either dishonest or lacking reflection.',
      source: 'Google Interview Guide',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #66',
    prompt: 'Whose handling of multiple offers works better?',
    mistake: {
      text: 'Hiding the other offer entirely to avoid seeming presumptuous.'
    },
    approach: {
      text: '\u201cI wanted to be transparent \u2014 I have another offer with a decision deadline of [date].\u201d'
    },
    whyItWorks: {
      text: 'Disclosing a competing offer and its timeline respectfully often speeds up a decision in your favor, while hiding it can cost you the ability to negotiate timing at all.',
      source: 'Glassdoor Salary Research',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #67',
    prompt: 'Whose reasoning for accepting a pay cut is more convincing?',
    mistake: {
      text: '\u201cI just really need any job at this point.\u201d'
    },
    approach: {
      text: '\u201cThe growth path and the work itself matter more to me right now than matching my last salary exactly.\u201d'
    },
    whyItWorks: {
      text: 'Framing a pay cut around long-term growth reassures the employer you\u2019re choosing the role deliberately, not settling out of desperation.',
      source: 'Glassdoor Salary Research',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #68',
    prompt: 'Whose explanation of a short stint reads better?',
    mistake: {
      text: 'Leaving the short role off the resume and hoping no one notices.'
    },
    approach: {
      text: '\u201cThe role turned out to be a mismatch on scope \u2014 here\u2019s what I clarified before my next move.\u201d'
    },
    whyItWorks: {
      text: 'Addressing a short tenure directly, with a lesson attached, is more credible than an unexplained gap that a background check or reference call would eventually reveal anyway.',
      source: 'Society for Human Resource Management (SHRM)',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #69',
    prompt: 'Whose "why this company" answer is more convincing?',
    mistake: {
      text: '\u201cI just want to work somewhere stable with good benefits.\u201d'
    },
    approach: {
      text: '\u201cI\u2019ve followed your recent expansion and I want to help solve the specific problem that creates for your team.\u201d'
    },
    whyItWorks: {
      text: 'A company-specific reason shows genuine targeted interest, while a generic answer about stability or benefits could apply to almost any employer.',
      source: 'LinkedIn Talent Solutions',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #70',
    prompt: 'Whose negotiation covers more ground?',
    mistake: {
      text: 'Negotiating salary and stopping there.'
    },
    approach: {
      text: 'Also discussing PTO, remote flexibility, and start date as part of the same conversation.'
    },
    whyItWorks: {
      text: 'Total compensation includes far more than base pay \u2014 raising flexibility and time off in the same conversation can matter more than a small salary bump.',
      source: 'Glassdoor Salary Research',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #71',
    prompt: 'Whose case-interview approach works better?',
    mistake: {
      text: 'Jumping straight to a final recommendation without showing the framework.'
    },
    approach: {
      text: 'Laying out a structure first \u2014 market, costs, competition \u2014 then working through it out loud.'
    },
    whyItWorks: {
      text: 'Case interviews usually grade the structure of your thinking as much as the final number, so showing your framework matters more than reaching a conclusion quickly.',
      source: 'Harvard Business Review',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #72',
    prompt: 'Whose first-time-manager answer is more convincing?',
    mistake: {
      text: '\u201cI haven\u2019t managed people yet, but I think I\u2019d be good at it.\u201d'
    },
    approach: {
      text: '\u201cI\u2019ve informally mentored two juniors on my team \u2014 here\u2019s how I approached that.\u201d'
    },
    whyItWorks: {
      text: 'Pointing to informal mentoring or leading without the title gives real evidence of management instincts, rather than an untested claim.',
      source: 'Harvard Business Review',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #73',
    prompt: 'Whose "what motivates you" answer sticks?',
    mistake: {
      text: '\u201cMoney, mostly, if I\u2019m being honest.\u201d'
    },
    approach: {
      text: '\u201cSolving a problem end-to-end and seeing the result used by real people.\u201d'
    },
    whyItWorks: {
      text: 'A motivation tied to the actual work gives the interviewer something to match against the role, while money as the stated driver raises retention concerns.',
      source: 'Society for Human Resource Management (SHRM)',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #74',
    prompt: 'Whose reschedule request goes over better?',
    mistake: {
      text: 'Cancelling last minute with no explanation or new time offered.'
    },
    approach: {
      text: 'Reaching out as early as possible with a brief reason and two or three alternative times.'
    },
    whyItWorks: {
      text: 'Offering alternative times along with an early heads-up shows respect for the interviewer\u2019s schedule and keeps the reschedule from looking like a lack of interest.',
      source: 'Indeed Career Guide',
      readTime: 8000
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #75',
    prompt: 'Whose relocation answer removes more doubt?',
    mistake: {
      text: '\u201cMaybe, I\u2019d have to think about it.\u201d'
    },
    approach: {
      text: '\u201cYes \u2014 I\u2019ve already looked into the area and I\u2019m ready to move within the timeline you need.\u201d'
    },
    whyItWorks: {
      text: 'A clear, prepared answer about relocation removes a major source of hiring risk, since uncertainty here can eliminate an otherwise strong candidate.',
      source: 'CareerBuilder Hiring Survey',
      readTime: 8000
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #76',
    prompt: 'Whose stakeholder story is more convincing?',
    mistake: {
      text: '\u201cI just made sure everyone was kept in the loop.\u201d'
    },
    approach: {
      text: '\u201cI aligned three teams with different priorities on one shared deadline by mapping out each team\u2019s constraint first.\u201d'
    },
    whyItWorks: {
      text: 'Naming the actual constraints you reconciled shows real cross-functional skill, while a vague claim of communication doesn\u2019t demonstrate how you handled competing priorities.',
      source: 'Harvard Business Review',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #77',
    prompt: 'Whose leadership-style answer is more useful to the interviewer?',
    mistake: {
      text: '\u201cI\u2019d say I\u2019m a pretty laid-back leader.\u201d'
    },
    approach: {
      text: '\u201cI set clear goals, then adjust how hands-on I am based on each person\u2019s experience level.\u201d'
    },
    whyItWorks: {
      text: 'A concrete, adaptable description of leadership style gives the interviewer something specific to evaluate, unlike a single vague adjective.',
      source: 'Society for Human Resource Management (SHRM)',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #78',
    prompt: 'Whose reaction to criticism reads better?',
    mistake: {
      text: '\u201cI don\u2019t really get much negative feedback, honestly.\u201d'
    },
    approach: {
      text: '\u201cA manager once told me my updates ran too long \u2014 I switched to a short bullet format after that.\u201d'
    },
    whyItWorks: {
      text: 'A specific piece of feedback you actually acted on shows you can take criticism constructively, while claiming to rarely receive any raises doubts about self-awareness.',
      source: 'Harvard Business Review',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #79',
    prompt: 'Whose questions are better tailored to who\u2019s asking?',
    mistake: {
      text: 'Asking the same generic questions to every interviewer in every round.'
    },
    approach: {
      text: 'Asking the hiring manager about priorities, and a peer about day-to-day collaboration.'
    },
    whyItWorks: {
      text: 'Matching your questions to each person\u2019s vantage point gets you more useful answers and shows you understand the different roles in the process.',
      source: 'Indeed Career Guide',
      readTime: 8000
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #80',
    prompt: 'Whose freelance history reads stronger?',
    mistake: {
      text: '\u201cI\u2019ve just been freelancing, nothing major.\u201d'
    },
    approach: {
      text: '\u201cI\u2019ve managed 12 client projects end-to-end, including scoping, delivery, and repeat business.\u201d'
    },
    whyItWorks: {
      text: 'Framing freelance work with real numbers and scope shows it as legitimate professional experience, not a gap or a placeholder between jobs.',
      source: 'LinkedIn Talent Solutions',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #81',
    prompt: 'Whose story about a failed project is more useful?',
    mistake: {
      text: '\u201cIt failed because of factors outside my control, honestly.\u201d'
    },
    approach: {
      text: '\u201cI missed an early warning sign \u2014 here\u2019s the check I now build into every project because of it.\u201d'
    },
    whyItWorks: {
      text: 'Owning a specific miss and the process change that followed shows real learning, while attributing failure entirely to outside factors avoids accountability.',
      source: 'Google Interview Guide',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #82',
    prompt: 'Whose stress-management answer is more convincing?',
    mistake: {
      text: '\u201cI just push through it, stress doesn\u2019t really affect me.\u201d'
    },
    approach: {
      text: '\u201cI break the workload into smaller pieces and flag risks early so surprises don\u2019t pile up.\u201d'
    },
    whyItWorks: {
      text: 'A concrete coping method shows practical self-management, while claiming immunity to stress can come across as unrealistic or untested.',
      source: 'American Psychological Association',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #83',
    prompt: 'Whose outfit fits the industry better?',
    mistake: {
      image: 'https://picsum.photos/seed/gamhub-interview-mismatch/800/450',
      imageAlt: 'A candidate dressed in a formal suit for a casual creative studio interview'
    },
    approach: {
      image: 'https://picsum.photos/seed/gamhub-interview-industryfit/800/450',
      imageAlt: 'A candidate dressed smart-casual, matching the norms of a creative studio'
    },
    whyItWorks: {
      text: 'Matching the industry\u2019s norms \u2014 not just \u201cdressing up\u201d in general \u2014 shows you understand the culture you\u2019re walking into.',
      source: 'Indeed Career Guide',
      readTime: 8000
    },
    imageReadTime: 4000
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #84',
    prompt: 'Whose "why did you leave with nothing lined up" answer works?',
    mistake: {
      text: 'Getting visibly uncomfortable and rushing past the question.'
    },
    approach: {
      text: '\u201cI needed to prioritise my wellbeing at the time, and I\u2019ve used the time since to prepare seriously for this search.\u201d'
    },
    whyItWorks: {
      text: 'A calm, honest answer paired with what you\u2019ve done since reassures an interviewer far more than visible discomfort, which tends to invite more follow-up questions.',
      source: 'Society for Human Resource Management (SHRM)',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #85',
    prompt: 'Whose live-coding round goes smoother?',
    mistake: {
      text: 'Coding in silence and only speaking when asked something.'
    },
    approach: {
      text: 'Narrating trade-offs out loud as you write, even before the code is finished.'
    },
    whyItWorks: {
      text: 'Interviewers watching a live-coding round are often assessing communication as much as correctness \u2014 silence gives them nothing to evaluate but the final result.',
      source: 'Google Interview Guide',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #86',
    prompt: 'Whose prep covers a mixed-format interview better?',
    mistake: {
      text: 'Preparing only technical answers or only behavioral stories, not both.'
    },
    approach: {
      text: 'Preparing a few strong stories and a few technical fundamentals, ready to switch between them.'
    },
    whyItWorks: {
      text: 'Many interviews blend behavioral and technical questions in the same session \u2014 preparing only one type leaves you flat-footed for the other half.',
      source: 'LinkedIn Talent Solutions',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #87',
    prompt: 'Whose description of scope is more precise?',
    mistake: {
      text: '\u201cI managed a team,\u201d with no further detail.'
    },
    approach: {
      text: '\u201cI led a team of 6 across two time zones, managing a $200k project budget.\u201d'
    },
    whyItWorks: {
      text: 'Specific numbers around team size, scope, or budget let an interviewer accurately judge the level of responsibility you actually held.',
      source: 'Harvard Business Review',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #88',
    prompt: 'Whose certification comes across as more relevant?',
    mistake: {
      text: 'Listing a certification\u2019s name with no context for why it matters.'
    },
    approach: {
      text: '\u201cI got certified specifically to close a gap on a project last year \u2014 here\u2019s how I applied it.\u201d'
    },
    whyItWorks: {
      text: 'Tying a certification to a real application shows it changed how you work, rather than sitting on a resume as an unused credential.',
      source: 'LinkedIn Talent Solutions',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #89',
    prompt: 'Whose "what are you looking for" answer is more useful?',
    mistake: {
      text: '\u201cI\u2019m open to pretty much anything, really.\u201d'
    },
    approach: {
      text: '\u201cI\u2019m looking for more ownership over a full project and closer collaboration with design.\u201d'
    },
    whyItWorks: {
      text: 'Specific criteria let the interviewer judge fit against the actual role, while an open-ended answer gives them nothing concrete to match against.',
      source: 'Indeed Career Guide',
      readTime: 8000
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #90',
    prompt: 'Whose story about disagreeing with a manager works better?',
    mistake: {
      text: '\u201cI just went along with it even though I disagreed.\u201d'
    },
    approach: {
      text: '\u201cI raised my concern with data, they made the final call, and I supported it fully once decided.\u201d'
    },
    whyItWorks: {
      text: 'Showing you can voice disagreement respectfully and still commit to the decision demonstrates both independent judgment and team reliability.',
      source: 'Harvard Business Review',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #91',
    prompt: 'Whose pre-interview routine calms nerves better?',
    mistake: {
      text: 'Cramming last-minute notes right up until the call starts.'
    },
    approach: {
      text: 'A short walk or a few minutes of slow breathing before logging on.'
    },
    whyItWorks: {
      text: 'A brief calming routine before the interview lowers physical tension, which tends to help recall and delivery more than last-minute cramming does.',
      source: 'American Psychological Association',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #92',
    prompt: 'Whose volunteer experience counts for more?',
    mistake: {
      text: 'Leaving volunteer work off entirely since it wasn\u2019t paid.'
    },
    approach: {
      text: '\u201cI coordinated a 20-person event as a volunteer \u2014 here\u2019s what that involved.\u201d'
    },
    whyItWorks: {
      text: 'Relevant volunteer work can demonstrate real, transferable skills \u2014 leaving it off entirely can mean losing evidence of experience, especially early in a career.',
      source: 'LinkedIn Talent Solutions',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #93',
    prompt: 'Whose cross-functional story is more convincing?',
    mistake: {
      text: '\u201cI worked with a lot of different teams on this.\u201d'
    },
    approach: {
      text: '\u201cI translated engineering constraints into terms marketing could plan around, which unblocked the launch.\u201d'
    },
    whyItWorks: {
      text: 'Naming the specific translation or bridge you provided between teams shows real cross-functional value, not just proximity to other departments.',
      source: 'Harvard Business Review',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #94',
    prompt: 'Whose "ideal work environment" answer is more useful?',
    mistake: {
      text: '\u201cI just like a good environment with nice people.\u201d'
    },
    approach: {
      text: '\u201cI do my best work with clear priorities and regular check-ins, less so with long stretches of no feedback.\u201d'
    },
    whyItWorks: {
      text: 'Specific working preferences help both sides judge fit honestly, while a generic answer about \u201cnice people\u201d gives the interviewer nothing to act on.',
      source: 'Society for Human Resource Management (SHRM)',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #95',
    prompt: 'Whose negotiation goes better with no posted range?',
    mistake: {
      text: 'Naming a number first with no research behind it.'
    },
    approach: {
      text: 'Researching typical pay for the role and location beforehand, then asking their range first.'
    },
    whyItWorks: {
      text: 'Going in with market research means you can evaluate any number they offer instead of anchoring the whole negotiation on a guess.',
      source: 'Glassdoor Salary Research',
      readTime: 8000
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #96',
    prompt: 'Whose explanation of a travel gap lands better?',
    mistake: {
      text: 'Downplaying it as if it doesn\u2019t matter or hoping it\u2019s skipped over.'
    },
    approach: {
      text: '\u201cI spent that time travelling and picked up [specific skill] along the way \u2014 here\u2019s how it applies.\u201d'
    },
    whyItWorks: {
      text: 'Connecting a travel gap to something concrete you gained keeps it from reading as unexplained time away, and shows intentionality.',
      source: 'Indeed Career Guide',
      readTime: 8000
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #97',
    prompt: 'Whose in-progress education comes across better?',
    mistake: {
      text: 'Not mentioning it at all until directly asked.'
    },
    approach: {
      text: '\u201cI\u2019m currently completing [program], expected [date] \u2014 happy to share how it applies here.\u201d'
    },
    whyItWorks: {
      text: 'Proactively mentioning in-progress education shows continued investment in your skills, and avoids it looking like something you were hiding.',
      source: 'LinkedIn Talent Solutions',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #98',
    prompt: 'Whose story about ambiguous instructions is stronger?',
    mistake: {
      text: '\u201cI just waited for clearer instructions before starting.\u201d'
    },
    approach: {
      text: '\u201cI made a reasonable assumption, flagged it clearly, and adjusted once I got more context.\u201d'
    },
    whyItWorks: {
      text: 'Showing you can move forward under ambiguity \u2014 while flagging your assumptions \u2014 is usually valued more than waiting for perfect clarity before acting.',
      source: 'Google Interview Guide',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #99',
    prompt: 'Whose networking-event pitch leads to more interviews?',
    mistake: {
      text: 'Handing over a resume and walking away after a brief hello.'
    },
    approach: {
      text: 'A 20-second pitch on what you do and what you\u2019re looking for, followed by a real question about their work.'
    },
    whyItWorks: {
      text: 'A short pitch paired with genuine curiosity about the other person tends to turn a networking chat into an actual conversation people remember afterward.',
      source: 'CareerBuilder Hiring Survey',
      readTime: 8000
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #100',
    prompt: 'Whose next interview improves more?',
    mistake: {
      text: 'Moving straight to the next application without reviewing what happened.'
    },
    approach: {
      text: 'Jotting down what went well and what felt shaky right after each interview, while it\u2019s fresh.'
    },
    whyItWorks: {
      text: 'A quick self-review after each interview turns every conversation into practice for the next one, compounding improvement over a job search instead of repeating the same gaps.',
      source: 'Harvard Business Review',
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #101',
    prompt: "Which reason for wanting a lateral move sounds stronger?",
    mistake: {
      text: "“I just want a change of scenery, honestly.”"
    },
    approach: {
      text: "“I want to build depth in a different function before eventually leading it.”"
    },
    whyItWorks: {
      text: "A clear developmental reason for a lateral move reassures a hiring manager you're being intentional, not just restless.",
      source: "Harvard Business Review",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #102',
    prompt: "Whose story about a difficult past manager stays professional?",
    mistake: {
      text: "“My old boss was a nightmare, honestly the worst.”"
    },
    approach: {
      text: "“We had very different communication styles, so I adapted how I gave updates to make it work.”"
    },
    whyItWorks: {
      text: "Focusing on how you adapted keeps the story about your skills, not a complaint about someone who isn't in the room to respond.",
      source: "Society for Human Resource Management (SHRM)",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #103',
    prompt: "Which answer to “what's your greatest strength” is more convincing?",
    mistake: {
      text: "“I'm a perfectionist, I guess.”"
    },
    approach: {
      text: "“I'm good at spotting the one detail that changes the whole plan — here's an example.”"
    },
    whyItWorks: {
      text: "A specific strength backed by an example is far more memorable than an overused, vague answer interviewers hear constantly.",
      source: "LinkedIn Talent Solutions",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #104',
    prompt: "Whose story about a demanding client works better?",
    mistake: {
      text: "“The client was just impossible to please.”"
    },
    approach: {
      text: "“I set clearer expectations upfront after the first friction point, which resolved most of it.”"
    },
    whyItWorks: {
      text: "Showing you adjusted your own approach demonstrates ownership, while blaming the client alone raises questions about flexibility.",
      source: "CareerBuilder Hiring Survey",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #105',
    prompt: "Whose explanation of a past demotion is more convincing?",
    mistake: {
      text: "Avoiding the topic and hoping the interviewer doesn't ask."
    },
    approach: {
      text: "“The team restructured and my scope changed — here's what I did with the role afterward.”"
    },
    whyItWorks: {
      text: "A brief, factual explanation followed by what came next is more reassuring than silence, which can suggest something worse happened.",
      source: "Indeed Career Guide",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #106',
    prompt: "Whose mentoring story lands better?",
    mistake: {
      text: "“I've helped a few people out here and there.”"
    },
    approach: {
      text: "“I mentored a junior for six months on a specific skill — they later led their own project.”"
    },
    whyItWorks: {
      text: "A specific outcome from mentoring shows real impact, while a vague claim of helping people doesn't give the interviewer anything to evaluate.",
      source: "Harvard Business Review",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #107',
    prompt: "Which example of initiative is stronger?",
    mistake: {
      text: "“I always try to go the extra mile at work.”"
    },
    approach: {
      text: "“I noticed a manual process wasting hours weekly, so I built a script to automate it without being asked.”"
    },
    whyItWorks: {
      text: "An unprompted, specific action shows real initiative, while a general claim about effort doesn't demonstrate anything concrete.",
      source: "Google Interview Guide",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #108',
    prompt: "Whose approach to a second-chance interview works better?",
    mistake: {
      text: "Pretending the earlier rejection never happened."
    },
    approach: {
      text: "“I applied here before and used the feedback to grow — here's what's different about me now.”"
    },
    whyItWorks: {
      text: "Acknowledging a past rejection and showing growth since then reframes it as persistence rather than something to hide.",
      source: "LinkedIn Talent Solutions",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #109',
    prompt: "Whose transition from a big company to a small one sounds more convincing?",
    mistake: {
      text: "“I just want less bureaucracy, that's really it.”"
    },
    approach: {
      text: "“I want more ownership over outcomes, which a smaller team structure gives me.”"
    },
    whyItWorks: {
      text: "Framing the move around ownership, not just frustration with process, shows a clear positive reason instead of only running from something.",
      source: "Indeed Career Guide",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #110',
    prompt: "Whose transition from a small company to a big one sounds more convincing?",
    mistake: {
      text: "“I just want more stability and a bigger paycheck.”"
    },
    approach: {
      text: "“I want to learn how processes scale at a larger organization, which I haven't had exposure to yet.”"
    },
    whyItWorks: {
      text: "A learning-focused reason shows genuine interest in what a larger company offers, beyond compensation alone.",
      source: "LinkedIn Talent Solutions",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #111',
    prompt: "Whose answer about time-zone collaboration is more useful?",
    mistake: {
      text: "“It's fine, I just work whenever it lines up.”"
    },
    approach: {
      text: "“I batch overlapping hours for real-time work and use async updates for the rest.”"
    },
    whyItWorks: {
      text: "A specific system for handling time-zone overlap reassures a hiring manager that collaboration won't quietly slip through the cracks.",
      source: "Indeed Career Guide",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #112',
    prompt: "Whose answer about work-life balance sounds more thoughtful?",
    mistake: {
      text: "“I don't really believe in work-life balance, I just work.”"
    },
    approach: {
      text: "“I protect focus time during the day so I can fully step away in the evening.”"
    },
    whyItWorks: {
      text: "A concrete practice shows a sustainable approach to balance, while dismissing the idea entirely can raise burnout concerns for a hiring manager.",
      source: "American Psychological Association",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #113',
    prompt: "Whose story about a missed deadline is more credible?",
    mistake: {
      text: "“It wasn't really my fault, other things got in the way.”"
    },
    approach: {
      text: "“I flagged the risk two days early and we adjusted scope together to still ship on time.”"
    },
    whyItWorks: {
      text: "Proactively flagging risk and adjusting scope shows ownership of a near-miss, rather than deflecting responsibility after the fact.",
      source: "Harvard Business Review",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #114',
    prompt: "Whose reason for interviewing at a competitor is more convincing?",
    mistake: {
      text: "“They're basically the same company, so why not.”"
    },
    approach: {
      text: "“Your approach to [specific area] is different in a way I want to be part of.”"
    },
    whyItWorks: {
      text: "Naming a specific difference shows you've actually compared the two companies, rather than treating the move as interchangeable.",
      source: "LinkedIn Talent Solutions",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #115',
    prompt: "Whose “above and beyond” story is more convincing?",
    mistake: {
      text: "“I just always try to do more than what's asked.”"
    },
    approach: {
      text: "“I stayed late to fix a client-facing bug before a demo, even though it wasn't assigned to me.”"
    },
    whyItWorks: {
      text: "A specific unprompted action gives the interviewer real evidence, while a general claim of doing more sounds like every other answer they hear.",
      source: "CareerBuilder Hiring Survey",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #116',
    prompt: "Whose “proudest project” answer is stronger?",
    mistake: {
      text: "“I'm proud of most of what I've worked on, honestly.”"
    },
    approach: {
      text: "“This specific project, because of the constraint we solved and what it meant for the team.”"
    },
    whyItWorks: {
      text: "Picking one project and explaining why it mattered gives the interviewer a real story, instead of a broad, unspecific claim.",
      source: "Google Interview Guide",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #117',
    prompt: "Whose handling of scope creep is more convincing?",
    mistake: {
      text: "“I just took on whatever got added, no complaints.”"
    },
    approach: {
      text: "“I flagged the added scope against the original timeline and we agreed what to deprioritise.”"
    },
    whyItWorks: {
      text: "Naming the trade-off explicitly shows you can manage scope proactively, rather than silently absorbing more work indefinitely.",
      source: "Harvard Business Review",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #118',
    prompt: "Whose unconventional career path reads better?",
    mistake: {
      text: "“It's a bit all over the place, I know.”"
    },
    approach: {
      text: "“Each move built a specific skill — here's how they connect to this role.”"
    },
    whyItWorks: {
      text: "Connecting the dots between pivots yourself gives the interviewer a coherent narrative instead of leaving them to guess at the pattern.",
      source: "LinkedIn Talent Solutions",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #119',
    prompt: "Whose delegation story is stronger?",
    mistake: {
      text: "“I just hand off tasks when I'm too busy.”"
    },
    approach: {
      text: "“I match tasks to each person's growth areas, then check in at agreed points.”"
    },
    whyItWorks: {
      text: "A deliberate approach to delegation shows real management thinking, rather than delegation as a last resort when overloaded.",
      source: "Harvard Business Review",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #120',
    prompt: "Whose approach to prioritising tasks is more convincing?",
    mistake: {
      text: "“I just do whatever feels most urgent in the moment.”"
    },
    approach: {
      text: "“I weigh impact and deadline together, then confirm priorities with my manager weekly.”"
    },
    whyItWorks: {
      text: "A defined method for prioritising, checked against a manager's expectations, is more reassuring than reacting moment to moment.",
      source: "Indeed Career Guide",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #121',
    prompt: "Whose handling of a counteroffer is more professional?",
    mistake: {
      text: "Accepting a counteroffer immediately without telling the new employer anything."
    },
    approach: {
      text: "Being transparent with the new employer about the counteroffer and your decision timeline."
    },
    whyItWorks: {
      text: "Being upfront about a counteroffer, whichever way you decide, keeps the relationship with the new employer intact if you do move forward.",
      source: "Glassdoor Salary Research",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #122',
    prompt: "Whose answer about being the youngest on a senior team works better?",
    mistake: {
      text: "“I know I'm younger, so I try to stay quiet in meetings.”"
    },
    approach: {
      text: "“I focus on bringing a clear point of view backed by data, regardless of tenure.”"
    },
    whyItWorks: {
      text: "Leading with substance rather than downplaying yourself because of age or tenure builds more credibility with a senior team.",
      source: "Harvard Business Review",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #123',
    prompt: "Whose answer about interview self-doubt reads better?",
    mistake: {
      text: "Hiding nerves and hoping no one notices the shaky start."
    },
    approach: {
      text: "Acknowledging a rough start briefly, then refocusing on a strong answer right after."
    },
    whyItWorks: {
      text: "Briefly resetting after a shaky moment, rather than pretending it didn't happen, keeps the rest of the interview from being derailed by it.",
      source: "American Psychological Association",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #124',
    prompt: "Whose reaction to a late-arriving interviewer works better?",
    mistake: {
      text: "Getting visibly frustrated when the interview starts late."
    },
    approach: {
      text: "Staying relaxed, using the extra minutes to review your notes."
    },
    whyItWorks: {
      text: "Staying composed when an interviewer runs late keeps the extra time useful instead of turning it into visible frustration that colors the rest of the conversation.",
      source: "Indeed Career Guide",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #125',
    prompt: "Whose short-notice interview prep is more effective?",
    mistake: {
      text: "Skipping prep entirely since there wasn't much time."
    },
    approach: {
      text: "A focused 20-minute review of the role, the company, and two key stories."
    },
    whyItWorks: {
      text: "Even a short, focused prep session covers the essentials far better than walking in with no preparation at all.",
      source: "CareerBuilder Hiring Survey",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #126',
    prompt: "Whose explanation of leaving a family business is more convincing?",
    mistake: {
      text: "“It just didn't work out with my family, long story.”"
    },
    approach: {
      text: "“I wanted to build my own track record outside the family name.”"
    },
    whyItWorks: {
      text: "A clear, forward-looking reason for leaving a family business reads as intentional career growth rather than an unresolved personal issue.",
      source: "LinkedIn Talent Solutions",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #127',
    prompt: "Whose explanation of a career break for personal reasons is more convincing?",
    mistake: {
      text: "Rushing past it and hoping it isn't followed up on."
    },
    approach: {
      text: "“I took time for family responsibilities, and I'm ready to fully re-engage now.”"
    },
    whyItWorks: {
      text: "A brief, direct explanation followed by clear readiness to return reassures an employer more than an evasive non-answer.",
      source: "Society for Human Resource Management (SHRM)",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #128',
    prompt: "Whose answer about staying organized is more convincing?",
    mistake: {
      text: "“I just kind of remember what needs doing.”"
    },
    approach: {
      text: "“I use a simple weekly board to track priorities and review it every morning.”"
    },
    whyItWorks: {
      text: "A concrete system for staying organized is more reassuring to a hiring manager than relying on memory alone.",
      source: "Indeed Career Guide",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #129',
    prompt: "Whose story about learning a new skill quickly is stronger?",
    mistake: {
      text: "“I'm a fast learner, I pick things up quickly.”"
    },
    approach: {
      text: "“I had two weeks to learn a new tool before a launch — here's how I structured that.”"
    },
    whyItWorks: {
      text: "A specific example of fast learning under a real deadline is more convincing than the generic claim “fast learner” on its own.",
      source: "Google Interview Guide",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #130',
    prompt: "Whose transition from military to civilian work is framed better?",
    mistake: {
      text: "Assuming the interviewer already understands military terminology and rank structure."
    },
    approach: {
      text: "Translating military experience into civilian terms the interviewer will recognize."
    },
    whyItWorks: {
      text: "Translating rank, responsibilities, and achievements into civilian-equivalent language helps an interviewer accurately judge the scope of your experience.",
      source: "LinkedIn Talent Solutions",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #131',
    prompt: "Whose answer about repetitive work is more convincing?",
    mistake: {
      text: "“I don't love repetitive tasks, but I do them.”"
    },
    approach: {
      text: "“I look for small ways to improve a repetitive process, even in a role that's mostly routine.”"
    },
    whyItWorks: {
      text: "Framing repetitive work as an opportunity to improve, not just tolerate, shows initiative even in less dynamic roles.",
      source: "Harvard Business Review",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #132',
    prompt: "Whose answer to “what would your references say” is more useful?",
    mistake: {
      text: "“They'd say good things, I think.”"
    },
    approach: {
      text: "“They'd point to my reliability under deadline pressure — here's an example they'd likely mention.”"
    },
    whyItWorks: {
      text: "Predicting a specific, verifiable point your references would raise gives the interviewer something concrete to check against.",
      source: "CareerBuilder Hiring Survey",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #133',
    prompt: "Whose “managing up” story is stronger?",
    mistake: {
      text: "“I just do what my manager tells me.”"
    },
    approach: {
      text: "“I noticed my manager was overloaded, so I proposed a weekly summary to save them time.”"
    },
    whyItWorks: {
      text: "A specific example of managing up shows initiative in supporting a manager's priorities, not just following instructions.",
      source: "Harvard Business Review",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #134',
    prompt: "Whose reason for wanting fewer meetings is more convincing?",
    mistake: {
      text: "“I just don't like meetings, they're a waste of time.”"
    },
    approach: {
      text: "“I do my best focused work in longer blocks, so I protect a few each day for deep work.”"
    },
    whyItWorks: {
      text: "Framing the preference around a documented style of working — not just a dislike of meetings — makes the request easier for a manager to support.",
      source: "Indeed Career Guide",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #135',
    prompt: "Whose answer about a boss's management style is more diplomatic?",
    mistake: {
      text: "“My old boss micromanaged everything, it was awful.”"
    },
    approach: {
      text: "“I thrive with more autonomy once trust is established — that's part of what draws me to this role.”"
    },
    whyItWorks: {
      text: "Framing a preference for autonomy positively, rather than criticizing a past manager's style, keeps the answer forward-looking.",
      source: "Society for Human Resource Management (SHRM)",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #136',
    prompt: "Whose story about handling a reorg is more convincing?",
    mistake: {
      text: "“It was chaotic, honestly, nobody knew what was happening.”"
    },
    approach: {
      text: "“I focused on what stayed the same — the core priorities — while the structure shifted around it.”"
    },
    whyItWorks: {
      text: "Focusing on what you controlled during a chaotic reorg shows composure, rather than dwelling on the disorder itself.",
      source: "Harvard Business Review",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #137',
    prompt: "Whose pitch to leadership lands better?",
    mistake: {
      text: "“I just mentioned the idea in passing during a meeting.”"
    },
    approach: {
      text: "“I framed the idea around the cost it would save and brought data to back it up.”"
    },
    whyItWorks: {
      text: "Framing a pitch around measurable impact, backed by data, is far more persuasive to leadership than an informal mention.",
      source: "Harvard Business Review",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #138',
    prompt: "Whose reasoning for choosing equity over salary is more convincing?",
    mistake: {
      text: "“I just liked the idea of stock options, sounded exciting.”"
    },
    approach: {
      text: "“I evaluated the company's growth trajectory and decided the upside was worth the trade-off.”"
    },
    whyItWorks: {
      text: "Showing you evaluated the trade-off deliberately reassures an employer the decision was informed, not just excitement about equity.",
      source: "Glassdoor Salary Research",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #139',
    prompt: "Whose question about team turnover gets a more useful answer?",
    mistake: {
      text: "Avoiding the topic entirely out of fear it seems negative."
    },
    approach: {
      text: "“How has the team's makeup changed over the past year?”"
    },
    whyItWorks: {
      text: "Asking about turnover directly, phrased neutrally, often surfaces useful context about team stability without sounding accusatory.",
      source: "Indeed Career Guide",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #140',
    prompt: "Whose answer about a tool they're excited to learn is more convincing?",
    mistake: {
      text: "“I'm open to learning whatever's needed, really.”"
    },
    approach: {
      text: "“I've been following [specific tool] and I'm looking for a role where I can apply it.”"
    },
    whyItWorks: {
      text: "Naming a specific tool or technology shows genuine curiosity, while an open-ended answer doesn't reveal any real interest.",
      source: "LinkedIn Talent Solutions",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #141',
    prompt: "Whose story about an under-resourced team is more convincing?",
    mistake: {
      text: "“We just didn't have enough people, it was tough.”"
    },
    approach: {
      text: "“I focused the team's limited time on the highest-impact work and cut the rest.”"
    },
    whyItWorks: {
      text: "Showing how you prioritised under real constraints demonstrates judgment, rather than only describing the difficulty itself.",
      source: "Harvard Business Review",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #142',
    prompt: "Whose pivot from freelance back to full-time is framed better?",
    mistake: {
      text: "“I just got tired of freelancing, wanted something steady.”"
    },
    approach: {
      text: "“I want to go deeper on one problem long-term, which freelancing didn't allow.”"
    },
    whyItWorks: {
      text: "A specific, positive reason for returning to full-time work reads as an intentional choice rather than freelancing simply not working out.",
      source: "LinkedIn Talent Solutions",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #143',
    prompt: "Whose handling of overlapping interview processes is smoother?",
    mistake: {
      text: "Losing track of which company said what and mixing up details."
    },
    approach: {
      text: "Keeping a simple tracker of each company's stage, contacts, and key details."
    },
    whyItWorks: {
      text: "A simple tracker prevents the kind of mix-up that can look careless when juggling several processes at once.",
      source: "CareerBuilder Hiring Survey",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #144',
    prompt: "Whose customer-escalation story is more convincing?",
    mistake: {
      text: "“I just apologised a lot until they calmed down.”"
    },
    approach: {
      text: "“I acknowledged the issue, gave a clear timeline for a fix, and followed up exactly when promised.”"
    },
    whyItWorks: {
      text: "A structured response — acknowledge, commit, follow through — shows real de-escalation skill, not just apologising.",
      source: "Society for Human Resource Management (SHRM)",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #145',
    prompt: "Whose signing-bonus negotiation is more effective?",
    mistake: {
      text: "Not mentioning it and assuming it isn't negotiable."
    },
    approach: {
      text: "“Given the base is fixed, would a signing bonus be possible to bridge the gap?”"
    },
    whyItWorks: {
      text: "Raising a signing bonus as an alternative lever when base salary is fixed often opens room the initial offer didn't show.",
      source: "Glassdoor Salary Research",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #146',
    prompt: "Whose reason for moving to a nonprofit is more convincing?",
    mistake: {
      text: "“I just want to do something more meaningful now.”"
    },
    approach: {
      text: "“I want to apply the same skills toward a mission I've supported personally for years.”"
    },
    whyItWorks: {
      text: "Connecting your skills to a specific, personally meaningful mission is more convincing than a general statement about wanting meaning.",
      source: "LinkedIn Talent Solutions",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #147',
    prompt: "Whose story about data changing their mind is more convincing?",
    mistake: {
      text: "“I'm pretty confident in my instincts, usually.”"
    },
    approach: {
      text: "“The numbers showed my initial plan wouldn't work, so I changed course before launch.”"
    },
    whyItWorks: {
      text: "A concrete example of updating a plan based on evidence shows intellectual honesty, which interviewers often value over unwavering confidence.",
      source: "Harvard Business Review",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #148',
    prompt: "Whose answer about speed vs quality trade-offs is more convincing?",
    mistake: {
      text: "“I always just try to do both perfectly.”"
    },
    approach: {
      text: "“I define what ‘good enough’ looks like upfront, based on what the deadline allows.”"
    },
    whyItWorks: {
      text: "Defining an explicit quality bar in advance shows a real trade-off process, rather than an unrealistic claim of never compromising.",
      source: "Google Interview Guide",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #149',
    prompt: "Whose approach to fast onboarding is more convincing?",
    mistake: {
      text: "“I just wait to be shown how things work.”"
    },
    approach: {
      text: "“I map out who owns what in my first week and set up early one-on-ones.”"
    },
    whyItWorks: {
      text: "A proactive onboarding plan shows you can ramp up quickly without waiting to be walked through everything.",
      source: "LinkedIn Talent Solutions",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #150',
    prompt: "Whose way of declining extra responsibilities is more professional?",
    mistake: {
      text: "Just saying no without any further explanation."
    },
    approach: {
      text: "“I want to keep quality high on my current priorities — can we revisit this after [date]?”"
    },
    whyItWorks: {
      text: "Declining with a clear reason and a specific alternative timeline avoids the answer sounding like a flat refusal.",
      source: "Harvard Business Review",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #151',
    prompt: "Whose story about a mentor is more convincing?",
    mistake: {
      text: "“I've had a few good mentors over the years.”"
    },
    approach: {
      text: "“A mentor once pushed me to own a project I felt underqualified for — here's what came of it.”"
    },
    whyItWorks: {
      text: "A specific story about a mentor's influence reveals something real about your growth, rather than a generic acknowledgment.",
      source: "Harvard Business Review",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #152',
    prompt: "Whose creative-problem-solving story is stronger?",
    mistake: {
      text: "“I just found a workaround, nothing too clever.”"
    },
    approach: {
      text: "“With no budget for the tool we needed, I repurposed an existing one in a way nobody had tried.”"
    },
    whyItWorks: {
      text: "A specific, resourceful example demonstrates creative problem-solving far better than downplaying the solution as unremarkable.",
      source: "Google Interview Guide",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #153',
    prompt: "Whose handling of being interrupted in meetings is more effective?",
    mistake: {
      text: "Staying quiet and letting the point go unmade."
    },
    approach: {
      text: "“Let me finish this thought, then I'd love your take.”"
    },
    whyItWorks: {
      text: "A calm, direct redirect keeps your point on the table without becoming confrontational.",
      source: "Society for Human Resource Management (SHRM)",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #154',
    prompt: "Whose preference for async communication is framed better?",
    mistake: {
      text: "“I just don't like being on calls all day.”"
    },
    approach: {
      text: "“I do my best thinking in writing, so I prefer async updates for anything that doesn't need real-time discussion.”"
    },
    whyItWorks: {
      text: "Framing async preference around how you think best, not just dislike of calls, makes the preference easier for a team to accommodate.",
      source: "Indeed Career Guide",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #155',
    prompt: "Whose hybrid-schedule negotiation is more specific?",
    mistake: {
      text: "“I'd like to work from home sometimes, if that's okay.”"
    },
    approach: {
      text: "“I'd like to be in-office Tuesday through Thursday and remote the other two days.”"
    },
    whyItWorks: {
      text: "A specific proposed schedule is easier for an employer to say yes to than a vague request for flexibility.",
      source: "Glassdoor Salary Research",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #156',
    prompt: "Whose roadmap question gets a more useful answer?",
    mistake: {
      text: "“What's the roadmap look like?”"
    },
    approach: {
      text: "“What's the single biggest priority for this team over the next two quarters?”"
    },
    whyItWorks: {
      text: "A focused, specific question about the top priority usually gets a clearer answer than an open-ended request for the whole roadmap.",
      source: "Harvard Business Review",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #157',
    prompt: "Whose story about saying no to a manager is more convincing?",
    mistake: {
      text: "“I just did what was asked, even when I disagreed.”"
    },
    approach: {
      text: "“I explained the trade-off clearly and proposed an alternative that still met the goal.”"
    },
    whyItWorks: {
      text: "Proposing an alternative alongside a respectful no shows problem-solving, not just resistance.",
      source: "Harvard Business Review",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #158',
    prompt: "Whose transition from academia to industry is framed better?",
    mistake: {
      text: "Assuming the interviewer understands academic titles and publication norms."
    },
    approach: {
      text: "Translating research experience into concrete, industry-relevant outcomes."
    },
    whyItWorks: {
      text: "Translating academic work into outcomes an industry interviewer recognizes — impact, deadlines, collaboration — makes the transition easier to evaluate.",
      source: "LinkedIn Talent Solutions",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #159',
    prompt: "Whose reaction to a hiring-freeze delay is more professional?",
    mistake: {
      text: "Withdrawing from the process immediately out of frustration."
    },
    approach: {
      text: "Asking for a realistic updated timeline and staying engaged if it's reasonable."
    },
    whyItWorks: {
      text: "Asking for a clear updated timeline, rather than reacting immediately, keeps the option open if the delay turns out to be short.",
      source: "CareerBuilder Hiring Survey",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #160',
    prompt: "Whose approach to repeated rejection stays healthiest?",
    mistake: {
      text: "Taking each rejection as proof something is fundamentally wrong."
    },
    approach: {
      text: "Asking for feedback where possible and adjusting one specific thing at a time."
    },
    whyItWorks: {
      text: "Treating each rejection as one data point to learn from, rather than a verdict, keeps a long search from eroding confidence unnecessarily.",
      source: "American Psychological Association",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #161',
    prompt: "Whose 30-60-90 day plan lands better?",
    mistake: {
      text: "Presenting a generic plan copied from a template online."
    },
    approach: {
      text: "A plan tailored to specific priorities mentioned earlier in the interview process."
    },
    whyItWorks: {
      text: "A plan built around what the company actually said it needs shows you were listening, not just following a generic template.",
      source: "Harvard Business Review",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #162',
    prompt: "Whose reason for wanting more autonomy is more convincing?",
    mistake: {
      text: "“I just don't like being told what to do.”"
    },
    approach: {
      text: "“I've consistently delivered independently, and I want a role that reflects that track record.”"
    },
    whyItWorks: {
      text: "Backing a request for autonomy with a track record makes it a credible ask rather than a general preference.",
      source: "LinkedIn Talent Solutions",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #163',
    prompt: "Whose approach to scope creep on a project is more convincing?",
    mistake: {
      text: "Absorbing every new request without pushback."
    },
    approach: {
      text: "Flagging new asks against the original scope and renegotiating the deadline when needed."
    },
    whyItWorks: {
      text: "Actively renegotiating scope or deadline, rather than silently absorbing more work, keeps projects realistic and prevents burnout.",
      source: "Harvard Business Review",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #164',
    prompt: "Whose “hardest decision” story is more convincing?",
    mistake: {
      text: "“I don't know, nothing really stands out.”"
    },
    approach: {
      text: "“Choosing to cut a feature I was attached to because the data didn't support it.”"
    },
    whyItWorks: {
      text: "A specific, honestly difficult decision reveals more judgment than a vague claim that nothing hard ever came up.",
      source: "Google Interview Guide",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #165',
    prompt: "Whose reasoning for choosing equity vs cash at a startup is stronger?",
    mistake: {
      text: "“I just took whatever mix they offered without really thinking about it.”"
    },
    approach: {
      text: "“I weighed the company's stage and runway before deciding how much cash I needed versus equity.”"
    },
    whyItWorks: {
      text: "Showing a deliberate evaluation of company stage and personal risk tolerance is more convincing than accepting a default split.",
      source: "Glassdoor Salary Research",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #166',
    prompt: "Whose transition from contractor to full-time at the same company is framed better?",
    mistake: {
      text: "“I just want the benefits and job security now.”"
    },
    approach: {
      text: "“I want to invest in the team's long-term goals in a way contract work didn't allow.”"
    },
    whyItWorks: {
      text: "Framing the move around deeper investment in the team's goals is more convincing than focusing only on benefits.",
      source: "LinkedIn Talent Solutions",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #167',
    prompt: "Whose prep for a skills assessment is more effective?",
    mistake: {
      text: "Skipping practice since the skill is already familiar."
    },
    approach: {
      text: "Doing a timed practice run beforehand to get used to the format and time limit."
    },
    whyItWorks: {
      text: "Practicing under the actual time constraint, not just the skill itself, prevents format surprises from costing you time on the real assessment.",
      source: "Indeed Career Guide",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #168',
    prompt: "Whose approach to a different working style on a team is more convincing?",
    mistake: {
      text: "“I just work around them, it's not a big deal.”"
    },
    approach: {
      text: "“I asked directly how they prefer to receive updates, and adjusted my style to match.”"
    },
    whyItWorks: {
      text: "Directly asking about a colleague's preferred working style shows adaptability, rather than quietly working around a mismatch.",
      source: "Society for Human Resource Management (SHRM)",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #169',
    prompt: "Whose post-interview LinkedIn follow-up is more effective?",
    mistake: {
      text: "Sending a generic connection request with no note."
    },
    approach: {
      text: "A brief, specific note referencing something discussed in the interview."
    },
    whyItWorks: {
      text: "A short, specific note gives the connection request context and keeps the interview fresh in the hiring manager's mind.",
      source: "LinkedIn Talent Solutions",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #170',
    prompt: "Whose reasoning for wanting fully remote over relocating is stronger?",
    mistake: {
      text: "“I just don't want to move, that's really it.”"
    },
    approach: {
      text: "“Remote work lets me stay near [specific commitment] while still delivering the same results.”"
    },
    whyItWorks: {
      text: "A specific reason tied to your own commitments is more convincing than a flat preference with no context.",
      source: "Indeed Career Guide",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #171',
    prompt: "Whose pitch for a newly created role is stronger?",
    mistake: {
      text: "“I just think this role should exist, generally.”"
    },
    approach: {
      text: "“Here's the specific gap I've identified and the outcomes I'd deliver in the first 90 days.”"
    },
    whyItWorks: {
      text: "A specific gap paired with expected outcomes gives a hiring manager something concrete to evaluate and champion internally.",
      source: "Harvard Business Review",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #172',
    prompt: "Whose “biggest professional risk” story is more convincing?",
    mistake: {
      text: "“I don't really take big risks, I play it safe.”"
    },
    approach: {
      text: "“I proposed a new approach that could have failed publicly — here's what happened.”"
    },
    whyItWorks: {
      text: "A real example of risk-taking, with the outcome explained, shows more courage and judgment than a claim of always playing it safe.",
      source: "Google Interview Guide",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #173',
    prompt: "Whose references list is more useful to a hiring manager?",
    mistake: {
      text: "A plain list of names with no context."
    },
    approach: {
      text: "Names with role, relationship, and best contact method clearly noted."
    },
    whyItWorks: {
      text: "Providing context alongside each reference saves the hiring manager time and shows you took the request seriously.",
      source: "CareerBuilder Hiring Survey",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #174',
    prompt: "Whose explanation of a gap for family responsibilities is more convincing?",
    mistake: {
      text: "Apologising repeatedly for taking the time."
    },
    approach: {
      text: "“I stepped away for family responsibilities and I'm fully ready to re-engage now.”"
    },
    whyItWorks: {
      text: "A brief, confident explanation followed by clear readiness reassures an employer more than repeated apology.",
      source: "Society for Human Resource Management (SHRM)",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #175',
    prompt: "Whose handling of technical difficulties on a video call is more professional?",
    mistake: {
      text: "Getting visibly flustered and apologising repeatedly."
    },
    approach: {
      text: "Calmly switching to a phone call or rescheduling if the issue can't be fixed quickly."
    },
    whyItWorks: {
      text: "A calm backup plan for technical issues — phone call, quick reschedule — keeps a glitch from overshadowing the actual interview.",
      source: "Indeed Career Guide",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #176',
    prompt: "Whose way of measuring success in a role is more convincing?",
    mistake: {
      text: "“I just try to do a good job, generally.”"
    },
    approach: {
      text: "“I track specific outcomes tied to the team's goals, reviewed monthly.”"
    },
    whyItWorks: {
      text: "A defined way of measuring success shows accountability, while a vague answer gives the interviewer nothing to evaluate.",
      source: "Harvard Business Review",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #177',
    prompt: "Whose approach to negotiating a probation period is more effective?",
    mistake: {
      text: "Accepting an unusually long probation without asking why."
    },
    approach: {
      text: "“What would success look like by the end of the probation period?”"
    },
    whyItWorks: {
      text: "Asking what success looks like during probation clarifies expectations upfront, rather than entering a vague evaluation period blind.",
      source: "Glassdoor Salary Research",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #178',
    prompt: "Whose explanation of leaving due to a layoff is more convincing?",
    mistake: {
      text: "Getting defensive as if it reflects poorly on them personally."
    },
    approach: {
      text: "“The team was restructured company-wide — here's what I've focused on since.”"
    },
    whyItWorks: {
      text: "A calm, factual explanation that names the broader restructuring avoids any implication of personal performance issues.",
      source: "Society for Human Resource Management (SHRM)",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #179',
    prompt: "Whose behavioral-interview prep covers more ground?",
    mistake: {
      text: "Preparing exactly one story for every possible competency."
    },
    approach: {
      text: "Preparing two or three stories per competency to avoid repeating the same one."
    },
    whyItWorks: {
      text: "Having multiple stories ready per competency avoids repeating the same example across different questions in the same interview.",
      source: "Google Interview Guide",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #180',
    prompt: "Whose approach to giving peer feedback is more convincing?",
    mistake: {
      text: "“I just try to be nice about it.”"
    },
    approach: {
      text: "“I focus on specific behavior and impact, and give it as close to the moment as possible.”"
    },
    whyItWorks: {
      text: "A specific, timely feedback method shows real skill, while “being nice” alone doesn't describe an actual approach.",
      source: "Harvard Business Review",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #181',
    prompt: "Whose awareness of interview scorecards is more useful?",
    mistake: {
      text: "Assuming the interview is just an open conversation with no structure."
    },
    approach: {
      text: "Asking what competencies the round is meant to assess, if it isn't shared upfront."
    },
    whyItWorks: {
      text: "Understanding what's actually being evaluated lets you steer answers toward what matters most in that specific round.",
      source: "LinkedIn Talent Solutions",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #182',
    prompt: "Whose reasoning for relocating internationally is more convincing?",
    mistake: {
      text: "“It just sounded like an adventure, honestly.”"
    },
    approach: {
      text: "“I researched the market, the role, and the logistics before committing to the move.”"
    },
    whyItWorks: {
      text: "Showing real research behind an international move reassures an employer the decision is durable, not just a whim.",
      source: "Indeed Career Guide",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #183',
    prompt: "Whose request for a remote equipment stipend is more effective?",
    mistake: {
      text: "Assuming it isn't offered and not asking at all."
    },
    approach: {
      text: "“Is there a stipend or reimbursement for home office equipment?”"
    },
    whyItWorks: {
      text: "Simply asking about a remote equipment stipend often surfaces a benefit that wouldn't otherwise be mentioned.",
      source: "Glassdoor Salary Research",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #184',
    prompt: "Whose reflection on a past decision is more convincing?",
    mistake: {
      text: "“I wouldn't really change anything, looking back.”"
    },
    approach: {
      text: "“I'd have asked for feedback earlier in that project — here's why.”"
    },
    whyItWorks: {
      text: "A specific, honest reflection on hindsight shows growth, while claiming nothing would change can come across as a lack of self-examination.",
      source: "Harvard Business Review",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #185',
    prompt: "Whose handling of a dominant interviewer works better?",
    mistake: {
      text: "Staying passive and letting the interviewer talk through most of the time."
    },
    approach: {
      text: "Politely steering back with a short, relevant point when a natural pause appears."
    },
    whyItWorks: {
      text: "Finding a natural pause to add a relevant point keeps you from disappearing entirely in a conversation dominated by the interviewer.",
      source: "Society for Human Resource Management (SHRM)",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #186',
    prompt: "Whose reason for wanting more customer-facing work is more convincing?",
    mistake: {
      text: "“I just think I'd be good talking to people.”"
    },
    approach: {
      text: "“I've noticed I get energy from direct feedback loops with users, more than from purely internal work.”"
    },
    whyItWorks: {
      text: "A specific observation about what energizes you is more convincing than a general assumption you'd be good at something untested.",
      source: "LinkedIn Talent Solutions",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #187',
    prompt: "Whose handling of competing deadlines is more convincing?",
    mistake: {
      text: "“I just work extra hours until everything's done.”"
    },
    approach: {
      text: "“I renegotiate one deadline transparently rather than quietly missing both.”"
    },
    whyItWorks: {
      text: "Transparently renegotiating one deadline is more sustainable and professional than relying on overwork to hit everything at once.",
      source: "Harvard Business Review",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #188',
    prompt: "Whose approach to building trust with a new team is more convincing?",
    mistake: {
      text: "“I just wait for trust to build naturally over time.”"
    },
    approach: {
      text: "“I deliver a few small, visible wins early and ask a lot of questions upfront.”"
    },
    whyItWorks: {
      text: "Early visible wins combined with genuine curiosity build trust faster than simply waiting for time to pass.",
      source: "Harvard Business Review",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #189',
    prompt: "Whose approach to staying current in their field is more convincing?",
    mistake: {
      text: "“I try to keep up when I have time, generally.”"
    },
    approach: {
      text: "“I follow three specific sources weekly and apply one new idea to my work each month.”"
    },
    whyItWorks: {
      text: "A specific, repeatable habit for staying current is more convincing than a vague intention with no structure behind it.",
      source: "LinkedIn Talent Solutions",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #190',
    prompt: "Whose reasoning for not pursuing an advanced degree is more convincing?",
    mistake: {
      text: "“I just never got around to it, honestly.”"
    },
    approach: {
      text: "“I weighed the cost against on-the-job learning and chose to build skills through real projects instead.”"
    },
    whyItWorks: {
      text: "A deliberate trade-off explanation shows the choice was intentional, not simply something that never happened.",
      source: "Indeed Career Guide",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #191',
    prompt: "Whose job-title negotiation is more effective?",
    mistake: {
      text: "Accepting a title that undersells the actual scope of the role."
    },
    approach: {
      text: "“Given the scope we discussed, would [title] reflect that more accurately?”"
    },
    whyItWorks: {
      text: "Raising a title mismatch directly, tied to the discussed scope, is a reasonable ask that's often easier to grant than a salary increase.",
      source: "Glassdoor Salary Research",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #192',
    prompt: "Whose example of advocating for themselves at work is stronger?",
    mistake: {
      text: "“I just hope good work gets noticed eventually.”"
    },
    approach: {
      text: "“I proactively shared my project's impact in a written update to leadership.”"
    },
    whyItWorks: {
      text: "Proactively surfacing your own impact shows self-advocacy, rather than passively hoping it gets noticed.",
      source: "Harvard Business Review",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #193',
    prompt: "Whose delivery of a requested work sample is stronger?",
    mistake: {
      text: "Submitting an old, unrelated piece of work as-is."
    },
    approach: {
      text: "Tailoring a work sample specifically to the problem the employer described."
    },
    whyItWorks: {
      text: "A work sample tailored to the employer's actual problem shows applied thinking, not just a portfolio dump of past work.",
      source: "Google Interview Guide",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #194',
    prompt: "Whose stated preference for org structure is more convincing?",
    mistake: {
      text: "“I just don't like hierarchy, generally.”"
    },
    approach: {
      text: "“I do my best work with clear decision rights and fast access to the people who can unblock me.”"
    },
    whyItWorks: {
      text: "Describing what you actually need — clear decision rights, fast access — is more useful to an interviewer than a general dislike of hierarchy.",
      source: "Society for Human Resource Management (SHRM)",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #195',
    prompt: "Whose story about disagreeing with a company decision is more diplomatic?",
    mistake: {
      text: "“I thought it was a bad call and I said so loudly.”"
    },
    approach: {
      text: "“I raised my concerns through the right channel, then supported the decision once made.”"
    },
    whyItWorks: {
      text: "Raising disagreement through the appropriate channel, then committing to the decision, shows professionalism without suppressing honest input.",
      source: "Harvard Business Review",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #196',
    prompt: "Whose answer to “how would your team describe you” is more convincing?",
    mistake: {
      text: "“They'd probably say good things about me.”"
    },
    approach: {
      text: "“They'd likely say I'm the one who double-checks the details before something ships.”"
    },
    whyItWorks: {
      text: "A specific, plausible description gives the interviewer something concrete, rather than a vague assurance of being well-regarded.",
      source: "CareerBuilder Hiring Survey",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #197',
    prompt: "Whose request for a later start date is more effective?",
    mistake: {
      text: "Just stating a date with no explanation."
    },
    approach: {
      text: "“I'd like to start on [date] to properly wrap up a personal commitment — does that work?”"
    },
    whyItWorks: {
      text: "A brief reason alongside the requested date makes the ask easier for an employer to accommodate without wondering why.",
      source: "Indeed Career Guide",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #198',
    prompt: "Whose transition from a large agency to in-house is framed better?",
    mistake: {
      text: "“I just wanted a change from agency life.”"
    },
    approach: {
      text: "“I want to go deep on one brand's long-term strategy instead of switching between clients.”"
    },
    whyItWorks: {
      text: "A specific reason tied to depth of focus is more convincing than a general desire for change from agency work.",
      source: "LinkedIn Talent Solutions",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #199',
    prompt: "Whose due-diligence question about company funding is more useful?",
    mistake: {
      text: "Avoiding the topic out of fear it seems too forward."
    },
    approach: {
      text: "“How is the company positioned in terms of runway or funding for the next year?”"
    },
    whyItWorks: {
      text: "Asking a direct, professional question about funding or runway is a reasonable part of evaluating an offer, not an overstep.",
      source: "Glassdoor Salary Research",
      readTime: 8500
    },
    readTime: 5500
  },
  {
    type: 'interview',
    title: 'INTERVIEW TIP #200',
    prompt: "Whose long-term interview habits improve fastest?",
    mistake: {
      text: "Treating each interview as a one-off with nothing carried forward."
    },
    approach: {
      text: "Keeping a running document of strong answers, questions asked, and lessons from each interview."
    },
    whyItWorks: {
      text: "A running personal playbook, updated after each interview, compounds improvement across an entire job search rather than starting from scratch each time.",
      source: "Harvard Business Review",
      readTime: 8500
    },
    readTime: 5500
  }
];
