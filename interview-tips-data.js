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
  }
];
