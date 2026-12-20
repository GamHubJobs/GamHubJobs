# Data models

The data is in MongoDB Atlas. Every model is a Mongoose schema in `backend/src/models/index.js`. Input is checked twice:

1. **At the API**, by a Zod schema for each request (`backend/src/lib/validate.js`), with tight limits and clear messages for the form.
2. **In the database**, by the Mongoose schema: required fields, allowed values (`enum`), lengths, email and link formats, number ranges, list sizes, and unique indexes.

Every model has `createdAt` and `updatedAt` (Mongoose `timestamps`).

## How the models relate

```mermaid
erDiagram
    User ||--o{ Session : "signs in with"
    User ||--o{ EmailToken : "is sent"
    User ||--o{ Company : owns
    User ||--o{ Job : posts
    User ||--o| TalentProfile : "has at most one"
    Company ||--o{ Job : "lists"
    User ||--o{ Application : "applies (candidate)"
    Job ||--o{ Application : receives
    User ||--o{ SavedJob : saves
    Job ||--o{ SavedJob : "is saved in"
    User ||--o{ SavedDocument : "writes (CV, letters, career plan)"
    User ||--o{ PracticeSession : practises
    User ||--o{ Payment : pays
    Payment ||--o| JobCredit : "buys job posts"
    JobCredit ||--o{ Job : "pays for"
    User ||--o{ FreeUsage : "uses free listing"
    User ||--o{ Notification : receives
    User ||--o{ Report : "reports a listing"
    User ||--o{ AuditLog : "acts (admins)"
```

Uploaded CV files are kept in MongoDB GridFS (bucket `cvs`). Each file's metadata records its owner, type and virus-scan result, and `Application.cvId` points to it.

## The main models

### User
| Field | Type | Rules |
| --- | --- | --- |
| email | String | required, unique, lower case, email format, at most 254 characters |
| passwordHash | String | required, bcrypt hash, never sent out (`select: false`) |
| name | String | required, at most 300 characters |
| phone | String | at most 30 characters |
| role | String | required: `candidate`, `employer` or `admin` |
| emailVerifiedAt, disabledAt, employerApprovedAt | Date | set when the email is confirmed, the account is suspended, or an employer is approved |
| googleId | String | unique when set ("Continue with Google") |
| emailNotices | Boolean | news emails on or off (security emails are always sent) |
| twoFactor | object | administrators only: encrypted authenticator secret and hashed recovery codes, never sent out |

### Job
Owned by an employer (`owner` → User), or added by GamHub Jobs (`owner` is null).

| Field | Type | Rules |
| --- | --- | --- |
| slug | String | required, unique: the job's address, `/job/<slug>` |
| owner | → User | the employer, or null |
| company | → Company | optional |
| title, companyName | String | required, at most 300 characters |
| location, category, type, salary, experience | String | at most 300 characters |
| description, requirements, perks, applyInfo | String | at most 20,000 characters |
| contactEmail | String | email format |
| logoUrl, applyUrl | String | web links, at most 1,000 characters |
| deadline | Date | open until the end of this day |
| plan | String | `free` or a paid plan |
| status | String | `pending`, `approved`, `rejected` or `closed` |
| reviewNote, approvedAt, expiresAt, featured, hidden, closedAt | | set by review, plans and suspensions |
| credit | → JobCredit | the paid bundle this post came from |
| change, changeAt, changeNote | | new text for a live job, waiting for review |

### Company
Owned by an employer (`owner` → User). Fields: `name` (required), `description`, `industry`, `location`, `website`, `email`, `phone`, `logoUrl`, `size`, `founded`. It has the same review fields as a job (`slug`, `plan`, `status`, `approvedAt`, `expiresAt`, `featured`, `hidden`).

### TalentProfile
One per candidate (`owner` → User, unique). Fields: `name` and `title` (required), `category`, `summary`, `skills` (at most 50), `experience`, `location`, `availability`, `jobType`, `salary`, `link`, `contactEmail`, `contactPhone`, `workHistory` and `education` (at most 30 entries each). The candidate also sets `visibility` (`public`, `employers` or `hidden`) and `showName` (`full` or `short`), and `consentAt` records when they agreed to publish. The review fields are the same as a job's.

### Application
| Field | Type | Rules |
| --- | --- | --- |
| job | → Job | required |
| candidate | → User | required. One application per candidate per job (unique index) |
| cvId | GridFS file | required: the CV sent |
| coverLetter | String | at most 20,000 characters |
| status | String | `submitted`, `reviewing`, `shortlisted`, `interview`, `offered`, `hired`, `rejected` or `withdrawn` |
| history | list | each change of status, with its date and the employer's note |
| jobTitle, companyName | String | kept so the candidate's history survives a deleted job |

### Report
A listing someone reported. Fields:
- `reporter` → User. Set to null if the reporter deletes their account.
- `targetType` (`job`, `company` or `talent`) and `target` (the listing).
- `targetName`, kept so the report still reads well if the listing is removed.
- `reason` (`scam`, `wrong`, `offensive`, `duplicate` or `other`) and `details` (at most 1,000 characters).
- `status` (`open`, `resolved` or `dismissed`).
- `decidedBy` → User, `decidedAt`, and the administrator's `note`.

A unique index allows one report per person per listing.

### Payment and JobCredit
A **Payment** is an order for a plan:
- `user` → User.
- `listingType`, `plan`, and `listingId` (the company or talent profile it is for).
- `amount` (at least 1, always taken from the server's price list) and `currency`.
- `status` (`pending`, `paid` or `cancelled`).
- `provider` (`manual` or `modempay`) and `reference`. Provider and reference together are unique, so one payment can't be counted twice.

A **JobCredit** is a bundle of job posts bought with one payment (`payment` → Payment, unique). It holds `total` (at least 1), `used` (at least 0) and `expiresAt`.

### Other models
| Model | Holds |
| --- | --- |
| Session | One per signed-in device: hashed session id, expiry (removed automatically), and when the admin last entered a code |
| EmailToken | Hashed one-time links for confirming email, resetting a password, changing email, and setting up two-step verification. Removed automatically when they expire |
| SavedJob | A job a person saved (unique per person and job) |
| SavedDocument | A person's CV draft, cover letters and career plan, with a revision number so two tabs can't overwrite each other |
| PracticeSession | An interview practice for one job: questions, answers and scores. One active session per job |
| FreeUsage | One row per free listing used. Its unique index enforces "one free listing each" |
| Notification | A message shown under Account |
| AuditLog | What administrators did (who, what, when). No passwords or file contents |
| RateLimit | Counts for the attempt limits, removed automatically |
