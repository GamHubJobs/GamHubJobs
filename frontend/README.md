# GamHub Jobs web app

React app for jobs, companies, talent, applications and the candidate, employer and admin dashboards.
It also has the CV Builder, cover letters, the career guide and interview practice. Signed-in people's work is
saved to their account; visitors' work stays on their device. These four features use no AI service.

Their content and rules are not copied by hand. Files in `src/site/` name what they need from the website's own
files, and `site-code.js` copies it at build time, so a fix on the website reaches the app too. The build stops if
something named there no longer exists.

In one terminal, in `backend/`: `npm install`, then `npm run dev`.
In another, here: `npm install`, then `npm run dev`, and open http://localhost:5180.

Test accounts: `candidate@example.test`, `employer@example.test` and `admin@example.test`, password `test-password`.

End-to-end tests: `npm run build` here, then `npm run test:app` in `tests/`.
