/* ============================================================
   MEET THE DEVELOPER — CONTENT
   developer-data.js

   Pure content, no logic. Edit the text below and the
   "Meet the Developer" page updates — developer.js never needs
   to change. Anything left empty ('' or []) is simply not shown.

   ✏️  The story below is a DRAFT written from what the site does.
       Replace it with your own words (real names, real moments —
       the more personal, the better it lands).

   avatar: full URL (https://…, //cdn…, data:image/…) OR a local
           path ('assets/avatars/zoex.jpg', '/assets/…', './x.png').
           Leave '' to show your initials instead.
   ============================================================ */

const DEVELOPER_PROFILE = {
  name:    'Muhammed Baba Suno',                        // ✏️ your name as you want it shown
  role:    'Founder & Developer',         // ✏️ shown under the name and in the sign-off
  badge:   '💻 Independent Developer',    // ✏️ small pill under the name
  avatar:  'assets/avatars/omar-ceesay.jpg',                            // ✏️ photo URL or local path (optional)

  eyebrow: 'BUILT IN THE GAMBIA',
  intro:   'I am Muhammed Baba Suno, a freelance web developer building platforms for The Gambia. This is why I created GamHub Jobs.',

  /* ── Section 1: the personal story ── */
  story: {
    label: 'Why I Built This',
    title: 'Good opportunities were easy to miss.',
    paragraphs: [
      'Job openings in The Gambia were scattered — a post in one group, a screenshot in another, a forwarded message with no deadline.',
      'Talented people were doing everything right: studying, gaining experience, staying ready. Yet a single missed listing could mean a missed career step.',
      'That felt like a problem worth solving properly.',
    ],
    punchlines: [
      'One scattered post.',
      'One missed deadline.',
      'And a great opportunity can pass by.',
    ],
  },

  /* ── Section 2: the problem ── */
  problem: {
    label: 'The Problem',
    title: 'WHY THIS\nKEEPS\nHAPPENING',
    paragraphs: [
      'Employers share openings wherever it is quickest — social media, messaging groups, notice boards. Nobody is doing anything wrong; there simply was no single, dependable home for it all.',
      'For job seekers, what matters is simple: seeing real opportunities in one place, and being able to apply with a CV and cover letter that show their best.',
    ],
  },

  /* ── Section 3: the solution (cards) ── */
  solution: {
    label: 'The Solution',
    title: 'SO SOMETHING\nWAS BUILT',
    cards: [
      {
        icon:  '🎯',
        title: 'Opportunities in One Place',
        text:  'Browse Gambian jobs and companies in one clean, searchable home instead of hunting across dozens of feeds.',
      },
      {
        icon:  '🛠️',
        title: 'Tools Built for You',
        text:  'A CV builder, cover letter generator, career guide and interview preparation — made around how Gambian job seekers actually apply.',
      },
      {
        icon:  '🤝',
        title: 'Talent Gets Seen',
        text:  'The Talent Board lets professionals present their skills and work so employers can find them.',
      },
    ],
  },

  /* ── Section 4: looking ahead ── */
  ahead: {
    label: 'Looking Ahead',
    title: 'The goal isn\'t just features.',
    text:  'It\'s for people to look back and say: "This made things easier. This understood our job market. This showed that problems don\'t have to be accepted — they can be solved."',
  },

  /* ── Closing card ── */
  closing: {
    text:      'GamHub Jobs exists to help people in The Gambia find work, present themselves well, and get discovered.',
    thanks:    'Thank you for trusting it.',
    thanksAlt: 'And thank you for sharing it.',
  },

  /* ── Optional: need a website built? (button hidden if `url` empty) ── */
  cta: {
    heading: 'Need a website or web platform built?',
    text:    'I build fast, modern web platforms for businesses and organisations in The Gambia.',
    label:   'Get in touch',
    url:     'mailto:gamhubjobs@gmail.com',   // ✏️ or 'https://wa.me/220XXXXXXX'
  },

  /* ── Optional links (rows with an empty `url` are skipped) ── */
  links: [
    // { label: 'WhatsApp', url: 'https://wa.me/220XXXXXXX' },
    // { label: 'GitHub',   url: 'https://github.com/your-handle' },
    // { label: 'LinkedIn', url: 'https://linkedin.com/in/your-handle' },
  ],
};
