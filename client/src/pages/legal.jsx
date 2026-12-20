import { Link } from 'react-router';
import { Page, useNoIndex } from '../ui.jsx';

// DRAFT. Based on the current website's text, changed to say what this app really does (docs/PRIVACY.md).
// A qualified person must review both pages before launch. Then remove <Draft /> and set the date.
const MAIL = 'gamhubjobs@gmail.com';
const Mail = () => <a href={`mailto:${MAIL}`}>{MAIL}</a>;
function Draft() {
  useNoIndex();
  return <p className="notice" role="note"><strong>Draft.</strong> This text has not been reviewed by a lawyer and is not in force yet.</p>;
}
const Part = ({ title, children }) => <section><h2>{title}</h2>{children}</section>;
const List = ({ items }) => <ul>{items.map((item, i) => <li key={i}>{item}</li>)}</ul>;

export const Privacy = () => (
  <Page title="Privacy policy" intro="What we keep about you, who sees it, and what you can do about it." narrow>
    <Draft />
    <div className="stack">
      <Part title="Who we are"><p>GamHub Jobs is a job and career website for The Gambia. We decide how your information is used. Questions: <Mail />.</p></Part>
      <Part title="What we keep">
        <List items={[
          'Your account: name, email address, phone number if you give one, and your password in a scrambled form that we cannot read.',
          'Candidates: the CV files you upload, your applications and cover letters, and your talent profile if you publish one.',
          'Saved work: your CV draft, letters, career plan and interview practice, when you are signed in. Before you sign in they stay on your device.',
          'Employers: your company page, job posts, orders and payment references. We never ask for card details.',
          'Records for safety: administrator decisions, payments, password changes, and each time an employer opens a CV or sees contact details.',
        ]} />
      </Part>
      <Part title="Who can see it">
        <List items={[
          'Everyone: live jobs and companies, and talent profiles that their owner shows to everyone. Contact details are not included.',
          'An employer: the name, email, phone, cover letter and CV of people who apply for their own jobs.',
          'Employers with a confirmed email: the contact details on talent profiles that their owner lets them find.',
          'Our administrators: accounts, listings and payments. They cannot open your CV, letters or practice answers.',
        ]} />
        <p>We do not sell your information. An employer who has already downloaded your CV keeps that copy, and we cannot take it back.</p>
      </Part>
      <Part title="Why we use it"><p>To run your account, send your applications, publish the listings you ask us to publish, keep the website safe, and send you news about your jobs and applications. You can turn that news off under <Link to="/account">Account</Link>. Security emails are always sent.</p></Part>
      <Part title="Services that help us">
        <List items={[
          'If you choose “Continue with Google”, Google tells us your name, your email address and an account number. Google then knows that you signed in here.',
          'If you pay online, ModemPay handles the payment. We send it only the price, the name of the plan and an order number. You give your payment details to ModemPay, not to us.',
          'A hosting company runs the website, a database company stores the information, and an email company delivers our messages. They handle information for us.',
          'Google Fonts supplies the letters you see, and Cloudflare supplies the tool that makes PDFs. They can see your internet address. Your CV is made into a PDF on your own device.',
        ]} />
      </Part>
      <Part title="Cookies and your device"><p>We set one cookie, and only when you sign in. It keeps you signed in. Your browser also remembers light or dark mode and work you have not saved to an account. We use no advertising cookies and no visitor tracking.</p></Part>
      <Part title="How long we keep it">
        <p>Until you delete it or your account. Deleting your account removes your personal information, files, applications and listings. We keep payment records without your name, safety records that hold only an internal number, and the titles of jobs in the history of people who applied. Backups may hold deleted information for a short time.</p>
      </Part>
      <Part title="Your choices">
        <List items={[
          <>Change your details, or delete your account, under <Link to="/account">Account</Link>.</>,
          'Delete a CV, hide your talent profile, or show a short name on it, at any time.',
          <>Ask for a copy of what we hold, or for a correction, at <Mail />. We answer within 14 working days.</>,
        ]} />
      </Part>
      <Part title="Age"><p>You must be at least 16. If you believe a younger child has an account, write to us and we will remove it.</p></Part>
      <Part title="Changes"><p>We will show the date of the latest version here, and tell account holders about important changes.</p></Part>
    </div>
  </Page>
);

export const Terms = () => (
  <Page title="Terms of service" intro="The rules for using GamHub Jobs." narrow>
    <Draft />
    <div className="stack">
      <Part title="The service"><p>GamHub Jobs lists jobs, companies and talent profiles, and offers tools for CVs, cover letters, career planning and interview practice. We are not a recruitment agency and cannot promise anyone a job. Using the website means you accept these terms and the <Link to="/privacy">privacy policy</Link>.</p></Part>
      <Part title="Your account"><p>You must be at least 16, give true details, and keep your password to yourself. Do not open several accounts to get around the limits on free listings.</p></Part>
      <Part title="Employers">
        <List items={[
          'Post only real, current vacancies, with correct information, for an employer you may speak for.',
          'Follow the law of The Gambia, including labour and equal opportunity law.',
          'Never ask applicants for money.',
          'Use the information of applicants only for that job, keep it safe, and delete your copies when you no longer need them.',
        ]} />
        <p>We review every job, company page and talent profile before it goes live. We may refuse or remove a listing, and tell you why.</p>
      </Part>
      <Part title="Candidates"><p>Give true information in your CV, profile and applications. Never pay anyone for a job or an interview. If an employer asks for money, tell us at <Mail />.</p></Part>
      <Part title="What is not allowed"><p>False or insulting content, anything against the law, harmful files or links, collecting other people&apos;s information, and trying to break or overload the website.</p></Part>
      <Part title="Paid plans"><p>The price in dalasi is shown before you order. If online payment is offered, you pay on the page of ModemPay, our payment company. Otherwise our team arranges it with you. The plan starts when the payment has arrived. A free plan is always offered.</p></Part>
      <Part title="Your content and ours"><p>Your CV, letters and other content stay yours. You allow us to show what you publish here. The design, code and name of GamHub Jobs are ours.</p></Part>
      <Part title="Responsibility"><p>We check listings, but we cannot guarantee that everything in them is right. As far as the law of The Gambia allows, we are not responsible for indirect losses from using the website.</p></Part>
      <Part title="Ending"><p>You can delete your account at any time under <Link to="/account">Account</Link>. We may suspend an account that breaks these terms.</p></Part>
      <Part title="Law and contact"><p>The law of The Gambia applies, and its courts decide any dispute. Write to us at <Mail />.</p></Part>
    </div>
  </Page>
);
