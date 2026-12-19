# Who can see what, in the new app

| Information | Visitor | Candidate | Employer | Admin |
|---|---|---|---|---|
| Live jobs and companies, including a company's public email and phone | Yes | Yes | Yes | Yes |
| A job's contact email | No | No | Own jobs | Yes |
| Talent profiles: name, work history, education | Yes | Yes | Yes | Yes |
| Talent contact details | No | Own | Confirmed email, 60 profiles an hour | Yes |
| CV files | No | Own | Sent to their own job, until withdrawn | **No** |
| Applications and cover letters | No | Own | Own jobs | Only totals |
| Saved CV drafts, letters, career plan, practice | No | Own | Own | Own |
| Names, emails and phones of users | No | Own | Their applicants | Yes |
| Payments | No | Own | Own | Yes |
| Audit log | No | No | No | Yes |

Some jobs copied from the website have an email inside their "how to apply" text. The employer published it for applicants.

**Deleting an account** removes the person, sessions, CV files, applications, profile, listings, saved documents, practice and
notifications. Kept: payment records without the person, audit entries that hold only an internal number, and applications other
people sent to a deleted employer, in those people's own history. Database backups may hold deleted data until they expire.

**Audit log:** admin decisions, payments, password changes, and each time an employer opens a CV. It holds internal
numbers, rejection notes and payment references, never passwords, CV contents or cover letters.

**Rate limits** store scrambled keys, not emails or addresses, and remove themselves within about an hour.

## Decisions for the owner
1. **How long employers keep access to CVs.** Today it lasts after a rejection, until the candidate withdraws or deletes
   the account. A limit, such as 6 months after the job closes, would be safer.
2. **Who counts as an employer.** Anyone can register as one and, after confirming an email, see talent contact details.
   Asking for one approved listing first would protect candidates more, but slows down new employers.
3. **Full names on public talent profiles.** This matches the current website. First name and initial would be more private.
4. **How long to keep the audit log.** There is no limit yet.
5. **The legal text** still needs a qualified review. It should match this page.
