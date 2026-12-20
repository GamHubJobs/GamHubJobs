# Who can see what, in the new app

| Information | Visitor | Candidate | Employer | Admin |
|---|---|---|---|---|
| Live jobs and companies, including a company's public email and phone | Yes | Yes | Yes | Yes |
| A job's contact email | No | No | Own jobs | Yes |
| Talent profiles: name, work history, education | If the candidate allows it | Same | Same | Same |
| Talent contact details | No | Own | Confirmed email, 60 profiles an hour. Can be made stricter, below | Yes |
| CV files | No | Own | Sent to their own job, until withdrawn | **No** |
| Applications and cover letters | No | Own | Own jobs | Only totals |
| Saved jobs, CV drafts, letters, career plan, practice | No | Own | Own | Own |
| Names, emails and phones of users | No | Own | Their applicants | Yes |
| Payments | No | Own | Own | Yes |
| Audit log | No | No | No | Yes |

Some jobs copied from the website have an email inside their "how to apply" text. The employer published it for applicants.

**Deleting an account** removes the person, sessions, CV files, applications, profile, listings, saved documents, practice and
notifications. Kept: payment records without the person, audit entries that hold only an internal number, and applications other
people sent to a deleted employer, in those people's own history. Database backups may hold deleted data until they expire.

**Job match:** skills and wishes are compared on the person's own device and never sent to us.

**Google sign-in** (off until it is set up): Google tells us the name, the confirmed email and an account number. We keep those three and no
Google password or key. Google learns that the person signed in here.

**Online payment** (off until it is set up): we send ModemPay the price, the name of the plan and our order number, nothing about the person.
The person gives ModemPay their own payment details. We keep ModemPay's payment number and its private lookup code. The draft privacy page says so.

**Audit log:** admin decisions, payments, password, email and account type changes, and each time an employer opens a CV or sees
a candidate's contact details. It holds internal
numbers, rejection notes and payment references, never passwords, CV contents or cover letters.

**Emails:** employers get at most one a day for each job with new applications, and candidates get one for each new step (not for "being
reviewed"). They go through the email provider and hold the job title and the news, never the applicant's name, letter, CV or the employer's
notes. Both can turn them off under Account. Confirmation, password and security emails are always sent.

**Rate limits** store scrambled keys, not emails or addresses, and remove themselves within about an hour.

## Decisions for the owner
Both settings below are built, tested and **switched off**. Nothing changes until you decide. The admin page **Policies** shows how many
applications and employers each would affect.

### 1. How long employers can open CVs: `CV_ACCESS_MONTHS`
Today there is no limit. **Proposal: 6 months after the job ends.** A job ends when it is closed, taken down, its plan ends or its
deadline passes, whichever is first.

| When the time is over | |
|---|---|
| The employer | Can no longer open or download the CV from us. Still sees the application: name, email, phone, cover letter, status and notes |
| The candidate's CV | **Not deleted.** It stays in the account, and stays open for other jobs whose time has not ended |
| Other applications | Not touched |
| Anonymised | Nothing |

- It is checked each time someone opens a CV, so it is exact and needs no nightly task. Turning it off or making it longer gives access back.
- Candidates and employers both see the date.
- **It cannot take back a CV that an employer already downloaded.** Your terms should ask employers to delete their copies.
- Commercial effect: an employer who wants to return to old applicants must ask them again. Six months covers most hiring.
- Ask a lawyer which period fits Gambian law, and whether the application's name, phone and letter should also be removed after a longer time.
  That would delete data, so it is not built.

### 2. Who sees talent contact details: `TALENT_CONTACT_POLICY`
| Setting | Who sees them | Effect on business |
|---|---|---|
| `confirmed-email` (now) | Any employer with a confirmed email | Easiest for employers. Anyone can register as one, so a scammer can collect contacts, up to 60 an hour |
| `approved-employer` (**proposed**) | Employers an administrator approved | Work for you: someone must check each employer. New employers wait, and some will leave. Safer candidates are also a selling point |
| `approved-job` | As above, with at least one job approved before | Strongest. But an employer who only wants to search for talent must post a job first, so talent search cannot be sold alone |

Before turning it on: approve the employers you know (**Users > Employers waiting for approval**), because everyone else loses access at
once. Decide what you check, for example a business registration number or a call to a known phone number, and how fast you answer.
Everyone can still read public profiles. Approval can be taken back, and both are recorded.

### 3. Talent profiles
Built and working now, because it gives candidates more control and takes nothing away:
- A candidate must agree before a profile is published. The date is kept.
- They choose who finds it (everyone, employers only, nobody) and which name shows (full, or first name and initial). It works at once.
  "Employers only" follows the setting above.
- Profile pages ask search engines not to list them. Copies made by others cannot be prevented.

For you to decide: should first name and initial be the **standard** for new profiles? It is safer, but employers may trust full names more.
Today the standard is the full name, as on the current website. On **that** website, profiles are still meant for search engines.

### 4. Others
- **How long to keep the audit log.** There is no limit yet. 12 months is common.
- **The legal text** still needs a qualified review. It should match this page.
