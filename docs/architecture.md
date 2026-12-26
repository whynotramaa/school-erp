# Kyambridge school ERP architecture

This document describes how the app is built and why. It covers the runtime, the code layout, the data model, and the rules that keep money and children's records correct. The order of work is in [build-plan.md](build-plan.md).

The product brief of 26 December 2026 is the source of requirements. Where the brief was silent or could not work as written, this document makes a choice. Those choices are listed in [Decisions the school must confirm](#decisions-the-school-must-confirm) and [Changes from the brief](#changes-from-the-brief).

## System overview

One Next.js app runs as one Node process and talks to one Postgres database. There is no queue, no cache server, and no second service.

```mermaid
flowchart LR
	subgraph Phone or office PC
		UI[Pages]
		SW[Service worker]
		Q[(IndexedDB queue)]
	end
	subgraph App in Singapore
		A[Server actions]
		S[POST /api/sync]
		W[POST /api/resend-webhook]
		F[Feature services]
		R[Pure rules]
	end
	DB[(Neon Postgres, Singapore)]
	E[Resend]
	UI --> A --> F
	UI --> Q --> S --> F
	SW --> UI
	F --> R
	F --> DB
	F --> E --> W --> F
```

| Part | Choice | Reason |
|---|---|---|
| App host | One always-on Render web service, 0.5 CPU and 512 MB, $7 a month, Singapore | Runs plain `next start`, stays awake, and moves to any Node host if the school changes provider |
| Database | Neon Free, `aws-ap-southeast-1` (Singapore) | 1 GB storage and 100 compute hours a month, next to the app |
| Database driver | `pg` with `drizzle-orm/node-postgres` | Neon recommends it for long-lived servers, and it supports interactive transactions. The same driver talks to local Postgres in tests |
| Login | Better Auth with the username and admin plugins | Required by the brief |
| Email | Resend, scheduled sends, one webhook | Removes the need for a job runner |
| Offline | Our own service worker in `public/sw.js`, `idb` for IndexedDB | Three pages need caching, which takes about 90 lines. `idb` is a thin wrapper, and one queue needs no more |
| PDF and print | `@react-pdf/renderer`, run in the browser | One layout serves print and download at A4, A5 and A6, and the small server does no PDF work |
| Spreadsheets | SheetJS 0.20 from its own CDN, run in the browser | The `xlsx` package on npm stopped at 0.18.5. The server receives plain rows and never opens an uploaded file |
| B.S. calendar | `nepali-date-converter`, wrapped in one module | See [Dates and money](#dates-and-money) |

Neon Free suspends the database after 5 idle minutes, so the first request of the morning takes slightly longer. The app must not poll the database, because polling would spend the 100 compute hours.

## Code layout

```text
src/
	app/                    routes only, grouped as (app) (offline) (auth)
		api/sync/             offline entries
		api/resend-webhook/   delivery updates
	features/
		accounts/             sign-in, passwords, audit list
		staff/
		reports/
		sync/                 offline entries and reviews
		school/               years, classes, sections, holidays, settings
		students/
		families/
		attendance/
		fees/
		payroll/
		expenses/
		exams/
		notifications/
	shared/
		access/               Actor, permissions, action wrapper
		audit/
		calendar/             B.S. dates, billing months, Kathmandu clock
		charts/               day chart, split bar, attendance calendar
		db/                   pool, transaction helper
		print/                ticket layout for receipts, invoices, and report cards
		money/
		numbering/            receipt and student numbers
		offline/              queue, sync client, status store
		ui/                   shadcn/ui components
```

Every feature folder uses the same file names.

| File | Holds | May import |
|---|---|---|
| `tables.ts` | Drizzle tables and constraints | `tables.ts` of other features |
| `input.ts` | Zod schemas shared by the form and the server | `shared` types |
| `rules.ts` | Pure functions with no database, clock, or network | `shared/money`, `shared/calendar` |
| `service.ts` | Writes. Opens the transaction, checks ownership, calls rules, writes audit | Anything except pages and components |
| `queries.ts` | Reads, always scoped to an `Actor` | Same as `service.ts` |
| `actions.ts` | Thin server actions built with the `action` wrapper | `input.ts`, `service.ts` |
| `components/` | Interface | `actions.ts`, `input.ts`, `shared/ui` |

CI enforces three rules, so nobody has to remember them.

- ESLint `no-restricted-imports` allows only `service.ts`, `queries.ts`, and `shared` to import the database.
- ESLint bans `any`, unused code, and any import from `components` or `app` into a rule or service.
- A script reads every source file with the TypeScript scanner and fails on any comment.

## Core types

These types are the contract between features.

```ts
type Actor =
	| { role: 'admin'; userId: string }
	| { role: 'accountant'; userId: string }
	| { role: 'teacher'; userId: string; staffId: string }
	| { role: 'parent'; userId: string; familyIds: readonly string[] };

type Paisa = number & { readonly __brand: 'Paisa' };
type AdDate = string & { readonly __brand: 'AdDate' };
type BsMonth = number & { readonly __brand: 'BsMonth' };

type AttendanceStatus = 'present' | 'absent';

type Mark =
	| { kind: 'pending' }
	| { kind: 'absent' }
	| { kind: 'scored'; hundredths: number };

type LedgerAccount =
	| { kind: 'student'; studentId: string }
	| { kind: 'familyCredit'; familyId: string };

type OfflineEntry =
	| { v: 1; id: string; userId: string; kind: 'attendance'; recordedAt: string; payload: AttendanceInput }
	| { v: 1; id: string; userId: string; kind: 'payment'; recordedAt: string; payload: PaymentInput };

type SyncResult =
	| { outcome: 'applied'; reference: string }
	| { outcome: 'needsReview'; reason: ReviewReason }
	| { outcome: 'rejected'; reason: RejectReason };
```

### Dates and money

- `Paisa` is a whole number. ₹900 is `90000`. The column type is `bigint`, read as a number, and every constructor rejects unsafe integers.
- Division happens in one function, `divideRounded`, which multiplies first and rounds half up to a whole paisa.
- `AdDate` is `YYYY-MM-DD` in a Postgres `date` column. Timestamps use `timestamptz`.
- `BsMonth` is a sortable integer. Poush 2083 is `208309`.
- Only `shared/calendar` may import the B.S. library or ask for today's date. Today is always computed in `Asia/Kathmandu`, never in the server's time zone.

The B.S. library choice matters because the packages disagree. Four npm libraries were compared. All four agree through 2083. From 2084, which starts on 14 April 2027, `nepali-datetime` gives different month lengths, while `nepali-date-converter`, `bikram-sambat`, and `ad-bs-converter` agree with each other. Hamro Patro confirms those three on the dates that were sampled.

| B.S. date | Hamro Patro | `nepali-date-converter` |
|---|---|---|
| 2084 Asar 1 | 15 June 2027 | 15 June 2027 |
| 2085 Baishakh 1 | 13 April 2028 | 13 April 2028 |
| 2085 Asoj 1 | 16 September 2028 | 16 September 2028 |

A test pins these dates. Compare the library with the published calendar each Chaitra, before the new year's invoices.

## Access control

Every request follows one path, and the page plays no part in the decision.

1. `action(permission, schema, handler)` reads the session from the database and builds the `Actor`.
2. It checks the permission against one table, `shared/access/permissions.ts`.
3. It parses the input with Zod.
4. The service checks ownership inside its transaction and does the work.

`/api/sync` runs the same four steps for each entry. Reads go through `queries.ts`, where every function takes the `Actor` first. A record outside the actor's reach returns "not found", so a changed URL reveals nothing.

| Permission | Admin | Accountant | Teacher | Parent |
|---|---|---|---|---|
| Take attendance, enter marks | Yes | No | Assigned only | No |
| Correct attendance, publish results | Yes | No | No | No |
| Create invoices, record payments and expenses | Yes | Yes | No | No |
| Reverse entries, change fee rules or waivers | Yes | No | No | No |
| View or run payroll, advances, and any report that includes salaries | Yes | No | No | No |
| View daily and monthly collections, expenses, and dues, without salaries | Yes | Yes | No | No |
| Add one-off charges, which must be above zero | Yes | Yes | No | No |
| Scan staff QR cards | Yes | Yes | No | No |
| Correct staff times, settle sync reviews, approve held emails | Yes | No | No | No |
| Manage students, families, accounts, settings | Yes | No | No | No |
| View attendance, fees, report cards | All | Fees only | Assigned classes, no fees | Own children, published results only |

`teacher_assignments` holds a teacher, a section, and an optional subject. Any assignment allows attendance for that section. Marks need the matching subject.

### Login

- `emailAndPassword.disableSignUp` is `true`. The app has no `/api/auth` route at all, so nobody can reach Better Auth's own endpoints, which would skip the audit log. Server actions call `auth.api` instead.
- Better Auth requires an email for every user. A teacher account uses `<teacher-id>@staff.invalid`. The `.invalid` domain can never receive mail, and the notification service refuses to send to it.
- Session cookie caching stays off. Each request checks the database, so a disabled account loses access on its next request.
- `must_change_password` on the user blocks every permission except changing the password.
- Sign-in limits are counters in Postgres. After five wrong passwords, one account name waits 15 minutes. One IP address gets 100 attempts in the same time, because all staff share the school's connection. The address limit needs `CLIENT_IP_HEADER`.
- A parent invite stores a SHA-256 hash of a random 32-byte token. Accepting it claims the row with one conditional update, so two clicks cannot create two accounts.

### Audit

`audit(tx, actor, change)` takes the open transaction as its first argument. A change and its audit row therefore commit together. Each row holds who, when, entity, old value, new value, and reason.

The app connects to Postgres as `app_runtime`, a role that has only `SELECT` and `INSERT` on the ledger, payment, invoice, allocation, and audit tables. Posted history cannot be edited even by a bug or by the Admin. Migrations run as a separate owner role. A test confirmed that Postgres rejects `UPDATE` and `DELETE` from such a role.

## Data model

The table names follow the brief. Additions are marked **new**. Every foreign key uses `ON DELETE RESTRICT`.

### School and people

| Table | Key columns and constraints |
|---|---|
| `academic_years` | B.S. year unique, start and end dates |
| `classes` | Name and order. A class lasts across years |
| `sections` | Year, class, name. Unique together |
| `holidays` | Date unique, name |
| `settings` | One typed row, including the fee approval record and grade bands |
| `students` | `code` unique (`STU-00001`), names, both parents' names, birth date nullable, address, admission date, `family_id` required |
| `enrollments` | Student, section, roll number, `started_on`, `ended_on`, `uses_transport`. Unique on student and year, and on section and roll number |
| `families` | Display name, `merged_into` when a match joins two families |
| `family_suggestions` | Student unique, target family, status `pending`, `confirmed`, or `rejected` |
| `guardians` | Family, name, phone, email, `user_id` nullable. Unique on family and email |
| `guardian_invites` | Guardian, token hash unique, expiry, accepted and cancelled times |
| `staff` | `code` unique, name, `user_id`, monthly salary, start and end dates, QR token hash |
| `teacher_assignments` | Staff, section, subject nullable |
| `number_counters` **new** | Scope and B.S. year as the key, last value |
| `login_attempts` **new** | Account name, window start, failure count |

**Every student has a family from the first day.** An only child is a family of one. The brief needs this rule, because parent invites and payments both belong to a family. It also makes sibling matching one operation, which moves one student into another family.

Sibling matching works as follows.

1. On admission or import, `normaliseName` lowercases both parents' names and collapses spaces.
2. If both names match another family, the student gets one row in `family_suggestions`. The unique student column means the student can never be asked about again.
3. **Confirm** moves the student and writes the audit entry. **Reject** leaves the student in their own family.
4. Until the Admin decides, the student keeps their own family. They can still be invoiced, pay, and get a receipt for that one child. They get no invite and no waiver, and no receipt covers them together with the suggested siblings.

Before a move, the service checks the old family for a parent account or unused credit. If it finds either, the Admin must choose what happens to it.

### Attendance and email

| Table | Key columns and constraints |
|---|---|
| `attendance_sessions` | Section and date unique, submitted by, `recorded_at` from the device, `synced_at` from the server |
| `attendance_records` | Session and student unique, status |
| `staff_attendance` | Staff and date unique, arrival, departure, `day_part`, pay decision `undecided`, `paid`, or `unpaid` |
| `notifications` | `event_key` and recipient unique, kind, `send_at`, `wanted`, `state`, `resend_id`, attempt times, lease time |
| `sync_operations` | Client ID as primary key, user, kind, payload, payload hash, outcome, result |
| `audit_logs` | Append only |

### Fees

| Table | Key columns and constraints |
|---|---|
| `fee_heads` | Name, kind `tuition`, `admission`, `exam`, `transport`, or `other` |
| `fee_rates` | Head, class nullable, amount, `effective_from` as a `BsMonth` |
| `one_off_charges` **new** | Student, head, amount above zero, earliest billing month, reason. Feeds admission, exam, and other charges into an invoice |
| `invoices` | Student and billing month unique, class name and previous balance as printed |
| `invoice_lines` | Invoice, head, amount, `one_off_charge_id` nullable and unique. A waiver is its own negative line |
| `payments` | Family, amount, mode, reference, received time, sync operation ID unique |
| `payment_allocations` | Payment, invoice line, signed amount |
| `ledger_entries` | One account, signed amount, kind, source row, `reverses_id` unique, posted time |
| `reversals` **new** | One reversed payment or invoice line, with the reason and date. Each can be reversed once |
| `receipts` | Number unique, payment unique, printed content as JSON, `first_printed_at` |

`app_runtime` may update one column across these posted tables, `receipts.first_printed_at`. The first print sets it, and every later print carries the word "Copy".

### Money out and exams

| Table | Key columns and constraints |
|---|---|
| `expense_categories`, `expenses` | Date, category, amount, mode, note. A wrong expense is marked as cancelled and stays in the list |
| `expense_photos` **new** | Expense unique, image bytes, limited to 200 KB |
| `salary_advances` | Staff, amount, date, mode |
| `payroll_runs` | `BsMonth` unique, status `draft` or `approved`, `paid_on` |
| `payroll_items` | Run and staff unique, copied salary, absence, other deductions, net pay |
| `advance_recoveries` **new** | Payroll item, advance, amount. The total for an advance cannot pass its amount |
| `exam_terms`, `subjects`, `exam_subjects` | Full and pass marks for theory and practical |
| `marks` | Student, exam subject, and component unique. A check constraint allows a score only when the status is `scored` |
| `mark_sheets` **new** | Exam subject and section unique, status `draft` or `submitted` |
| `report_cards` | Student, term, and version unique, content as JSON, published time |

Bill photos live in Postgres. The browser shrinks each image before upload. At 20 bills a month they use about 50 MB a year, they are covered by the same backup, and they need no storage account. Move them to object storage if the database passes 700 MB.

## Fees

### Posting rules

All ledger writes go through one function, `postEntries(tx, entries)`. Each caller first locks the family row with `SELECT ... FOR UPDATE`, so two staff members cannot allocate the same credit.

| Event | Student ledger | Family credit |
|---|---|---|
| Invoice issued | `+` each charge, `-` waiver | None |
| Payment allocated | `-` allocated amount | None |
| Payment above dues | None | `-` the excess |
| Credit used on a new invoice | `-` amount used | `+` amount used |
| Payment reversed | `+` each allocated amount | `+` the excess |
| Charge reversed, not yet paid | `-` the charge | None |
| Charge reversed, already paid | `-` the charge, `+` the amount allocated to it | `-` the amount allocated to it |

A balance is the sum of entries. A positive balance is money owed. A family payment's excess belongs to the family and not to one child, so the credit survives when a child leaves.

Reversing a charge undoes its allocations in the same transaction, so the money returns to the family as credit. Reversed lines are left out of the oldest dues. Reversing a payment also reverses any later use of its credit. The receipt keeps its number and shows as cancelled when a reversing entry exists.

### Monthly invoice run

1. The Accountant selects a `BsMonth` and sees a preview, including held invoices and the reason for each hold.
2. The run opens one transaction per family. A failure affects one family, and running the month again completes the rest.
3. Each invoice takes every unbilled one-off charge whose earliest month is the billing month or before it. The unique `one_off_charge_id` stops a charge from being billed twice.
4. The insert uses `ON CONFLICT DO NOTHING` on student and billing month, so a second run charges nothing.
5. The service applies family credit to the oldest dues.

The run refuses to start until the Principal has approved the current fee table. Changing a rate clears the approval. A class with a blank rate holds its invoices.

Issued invoices never change. The Admin fixes a wrong charge with a reversing entry. A replacement charge goes on the next invoice through `one_off_charges`.

### Opening balances

The school will have unpaid dues on launch day. Old dues enter as one-off charges under a "Previous dues" head. Old advances enter as payments with the mode `opening`, which create credit but no receipt and stay out of cash flow. The Principal approves the totals before the first real invoice.

### Sibling waiver

`chooseWaivedStudent(siblings, month)` is a pure function that returns one student or nobody.

1. Keep siblings whose enrollment was active on the first day of the billing month. This one test produces the "next B.S. month" rule for admission and leaving. The family links are read at the time of the run, so siblings confirmed on the 10th get the waiver on an invoice first issued on the 15th.
2. Return nobody if fewer than three remain.
3. Sort by birth date, then admission date, then student ID, and return the last.

If any of the three or more siblings has no birth date, the function returns `held`, and every invoice in that family waits. Without that date the youngest child is unknown, and an issued invoice could not be corrected later.

### Receipt numbers

The number comes from an `UPDATE` on `number_counters` inside the payment transaction. A rollback returns the number, so the series has no gaps or repeats. The year is the B.S. calendar year of the posting date.

This pattern was tested on Postgres 17. The test sent 200 payments three times each in random order, with 50 forced failures mixed in, across 40 connections. It produced 200 receipts numbered 1 to 200, and the 400 repeats returned the original number.

## Offline entries

Only two screens work offline, **Take attendance** and **Collect fees**.

- Each screen has one fixed URL and renders in the browser from IndexedDB. The class or family is chosen inside the page. The service worker can then cache one page with no personal data in it.
- Submitting always writes to the queue first, online or offline. There is one code path, so the offline path is used every day.
- Entries go to `POST /api/sync`, not to a server action. A server action ID can change with a deploy, which would strand entries saved before it. The `v` field keeps old payloads readable.
- Sync runs after each save, when the page opens, when the app returns to the front, and when the connection comes back. iPhones have no background sync, so the app shows the count of unsynced entries on every screen.
- The app asks the browser for persistent storage and tells staff to install it to the home screen. Browsers may clear data from sites that are not installed.

| State shown | Meaning |
|---|---|
| Saved on this device | In the queue, not sent |
| Syncing | Request in progress |
| Synced | Server returned `applied` |
| Needs attention | Server returned `needsReview` or `rejected`, or the login expired |

### Server steps for each entry

1. Check the actor, the permission, and that the entry's `userId` is the signed-in user or that the user is an Admin.
2. Begin a transaction and insert the entry ID into `sync_operations` with `ON CONFLICT DO NOTHING`.
3. If the ID exists, return the stored result. If the payload hash differs, reject the entry.
4. Apply the entry, store the result, and commit.

A second request with the same ID waits for the first to commit, then returns the same answer.

| Case | Outcome |
|---|---|
| Attendance exists for that class and day | The first synced session stands. The entry is stored as `needsReview` |
| Attendance date is a holiday or in the future | `rejected` |
| Attendance syncs on a later day | Applied. Absence emails wait for the Admin |
| A student joined the class after the phone loaded it | Applied. The Admin sees that the student has no record |
| Family balance changed before a payment synced | Applied. The split is recalculated, and any excess becomes family credit |
| Login expired | Entry stays on the device until the same person signs in |
| Account was disabled | Entry stays on the device until an Admin signs in there and submits it |
| A child in the payment has moved to another family | Posted to the new family if every child in the payment moved together. Otherwise `needsReview` |

A payment entry carries the family ID and the student IDs that the phone showed. The server finds the current family from the students, under the family lock. A payment is never `rejected`, because the cash is already in the drawer. The Admin must settle every payment in `needsReview`, and the dashboard shows the count.

Signing out first tries to sync. If attendance is still unsynced, the app warns the user and clears it only after they confirm. If a payment is still unsynced, sign-out is refused, because clearing it would destroy the only record of the cash. After sign-out, the queue and the saved classes and families are gone. An expired login is not a sign-out and clears nothing.

An Admin who signs in on a device can see and submit another person's stuck entries. The entry keeps its original ID, so it cannot be posted a second time if the first person returns. The audit log records both people.

## Emails

Every message goes through `notifications/service.ts`. SMS can be added there later without changes to attendance or fees.

### States

The table stores what the school wants (`wanted` is `send` or `cancel`) apart from what Resend has done (`state`). One function, `deliver(notificationId)`, compares the two and makes the next call.

```mermaid
stateDiagram-v2
	[*] --> pending
	[*] --> held: synced on a later day
	held --> pending: Admin approves
	held --> cancelled: Admin rejects
	pending --> scheduled: Resend accepts
	pending --> cancelled: cancelled before the call
	pending --> failed: rejected or over quota
	pending --> unknown: no answer for 24 hours
	failed --> pending: retry
	failed --> cancelled: corrected to Present
	unknown --> scheduled: Admin sends
	scheduled --> cancelled: Resend confirms cancel
	scheduled --> sent
	scheduled --> failed: bounced
```

- Attendance and its notification rows commit in one transaction. `deliver` runs after the commit, so a Resend outage cannot block attendance.
- The Resend idempotency key is the notification ID plus an attempt number. A repeat after no answer keeps the same key. A retry after a definite failure uses the next attempt number, because Resend would treat the old key as already handled. Resend remembers a key for 24 hours. A row with no answer after 24 hours becomes `unknown`, and the Admin decides whether to send it. An automatic retry could send the email twice.
- A short lease on the row stops two requests from delivering it at the same time.
- `deliver` reads `wanted` again after every answer from Resend. A cancel that arrives while the schedule call is in flight is therefore still carried out.
- The next staff request sweeps every row where `wanted` and `state` disagree, at most once a minute. The sweep covers a crash after the commit and a cancel call that timed out. No scheduled job is needed.
- Until Resend confirms a cancel, the Admin sees "Cancel not confirmed".
- The Resend webhook moves rows to `sent` or `failed`. The app verifies the signature and ignores updates that would move a row backwards.

### Corrections

The state of the absence email decides the action. The app's clock does not, because a correction at 59 minutes and 59 seconds can lose the race with Resend.

| Admin changes to | State of the absence email | Action |
|---|---|---|
| Present | `pending`, `held`, `failed`, or `scheduled` | Cancel it. A cancelled row cannot be retried |
| Present | `unknown` | Look at the email in Resend first. The Admin then cancels it or sends a correction |
| Present | Cancel refused because it was sent | Send a correction email |
| Present | `sent` | Send a correction email |
| Absent | None or `cancelled`, less than an hour since sync | Schedule for the class's original send time |
| Absent | None or `cancelled`, later the same day | Send now |
| Absent | None or `cancelled`, on a later day | Hold it. The correction screen asks the Admin whether to send |

Resend cannot restart a cancelled email. If a child goes from Absent to Present and back, the second email is a new row. Its `event_key` carries a revision number, for example `absence/<session>/<student>/2`.

### Quota

Resend Free allows 100 emails a day and 3,000 a month. The day resets at midnight UTC, which is 05:45 in Nepal, before school starts. With two parent emails per child, 50 absent children use the whole day. The Admin sees a warning at 80. An email over the limit becomes `failed` with the reason shown, and stays available for retry.

## Payroll and reports

- Pay for one unpaid day is `divideRounded(salary, 30)`. A half day is `divideRounded(salary, 60)`.
- Creating a draft lists each person's working days in the month, leaving out Saturdays, holidays, and days outside their employment. Each working day with no attendance row gets one marked `undecided`.
- A run cannot be approved while any day is `undecided`, or before the month has ended. A missing QR scan therefore never cuts pay by itself.
- For someone who joins or leaves mid-month, the Admin sets the deduction by hand.
- Approval copies every figure into `payroll_items`. Later salary changes affect only later months.
- A student QR card holds a link, `/c/<code>`, with a random code from `students.card_code`. The page it opens depends on who scans. The Admin gets the student, the Accountant gets the fee account, a teacher of that class gets the name and roll number, and a parent gets their own child. Everyone else sees only the school's contact details. Replacing a card changes the code, so the old card stops working.
- `APP_URL` is printed inside every student card. Set the final domain before you print cards.
- A staff QR card holds a random token. The office can print a new card, which disables the old one.
- **Cash flow** counts payments, reversals, expenses, advances, and payroll on the date each one happened. Payroll counts on `paid_on`.
- **Profit and loss** counts fees billed after waivers, expenses, and approved salaries for the B.S. month.

## Exams

- `gradeFor(marks, fullMarks, bands)` compares whole numbers, so 79.99% never rounds up to an A.
- Marks move from `draft` to `submitted` to `published`. Teachers can edit drafts only.
- Publishing calculates each result once and saves it in `report_cards`. Changing a published mark needs a reason. One transaction recalculates the whole class and creates a new version of every card that changed, so no two current cards disagree about rank.
- Rank uses total marks across every section of the class. After a tie at first place, the next rank is third. Students with a missed exam or an NG are left out before ranking.

## Tests

The brief asks for these tests, so they are part of each unit.

| Layer | Tool | Covers |
|---|---|---|
| Rules | Vitest, no database | Waiver, allocation, payroll, grades, calendar, email decisions |
| Services | Vitest with Postgres in Docker | Transactions, constraints, access refusals, repeated and concurrent requests |
| Flows | Playwright at phone size | One main flow per role, plus offline attendance and offline payment |

- The access test is a table of every permission and every role. Adding a permission without a row fails the type check.
- A property test posts random payments, invoices, and reversals. It then checks that student balances equal unpaid invoice lines.
- Resend is replaced by a fake in tests, behind the notification service.
- All test students are invented.

## Operations

- **Environments.** Development uses Docker Postgres with an invented school. Production uses Neon. Real student data never leaves production.
- **Backups.** Neon Free keeps only 6 hours of history. A nightly GitHub Actions job runs `pg_dump`, encrypts the file with a passphrase, and keeps it for 90 days. The dump includes bill photos, so check the total against GitHub Free's 500 MB of storage each term. GitHub emails the repository owner when a job fails. The Principal keeps the passphrase on paper.
- **Logs.** The logger accepts an event name, IDs, and an error code. It has no field for free text, so names and phone numbers cannot reach it.
- **Deploys.** Migrations run before the new version starts. Each migration must work with the previous app version.
- **Monthly cost.** Hosting is $7. The database, email, and backups are $0 within their free limits. The domain is a yearly cost.

## Changes from the brief

| Brief | This design | Reason |
|---|---|---|
| Families are created when siblings are confirmed | Every student starts in a family of one | Only children also need parent accounts and receipts |
| "A Neon driver" | The standard `pg` driver | Neon recommends it for this type of host |
| "No background job" for emails | Still none, plus a sweep on staff requests | Covers a crash between saving attendance and calling Resend |
| Payment modes on payroll not mentioned | `paid_on` added to a payroll run | Net cash flow would otherwise leave out salaries |
| Fixed table list | Seven added | One-off charges, counters, login limits, bill photos, advance recoveries, reversals, mark sheets |
| Sign-out clears the device after a warning | Refused while a payment is unsynced | The queue holds the only digital record of that cash |
| A late change to Absent emails at once | Held if made on a later day | Matches the brief's rule for attendance that syncs late |

## Decisions the school must confirm

Building can start before these are answered. Each default is a setting or one function.

| Question | Default until answered | Needed before |
|---|---|---|
| What is the school's domain? | Emails come from `School ERP <otp@ramaa.tech>`. Change `EMAIL_FROM` after the school verifies its own domain | Launch |
| How many students are there, and how many have parent emails? | Under 500 students, Resend Free | Stage 3 |
| Does a child admitted mid-month pay the full month? | Yes, and they appear on that month's invoice | Stage 4 |
| Should a missing birth date hold the whole family's invoices? | Only in families of three or more | Stage 4 |
| Do all three children in the sample receipt use transport? | Yes. Tuition of 3,100 less 900, plus three lots of 500, is 3,700 | Stage 4 |
| Do siblings confirmed mid-month get the waiver on an invoice not yet issued for that month? | Yes | Stage 4 |
| May the Accountant add one-off charges? | Yes, above zero only | Stage 4 |
| Is payroll paid on one date for all staff? | Yes | Stage 5 |
| Is class rank counted across all sections? | Yes | Stage 6 |
| Which grading directive applies? | The bands in the brief | Stage 6 |
| Is GPA weighted by credit hours? | No, a plain average of subject grade points | Stage 6 |
| Does failing theory or practical alone give NG? | Yes, if either is below its pass mark | Stage 6 |

On grading, one unofficial site says that a Letter Grading Directive 2083 replaced the 2078 directive in May 2026 and kept the same bands. No official copy was found. The school should get the current text from the Curriculum Development Centre.

## Rejected alternatives

| Option | Why not |
|---|---|
| Vercel | The Hobby plan is for personal or non-commercial use. Pro is $20 a month |
| Cloudflare Workers Free | 10 ms of CPU per request is too little for server rendering and password hashing |
| Render Free | Sleeps after 15 minutes and takes about a minute to wake |
| Postgres row-level security | It would repeat the permission rules in a second language. Scoped queries and a table of refusal tests cover the same risk |
| A full sync engine | Two append-only entry types do not need one |
| Editable balances with history | The brief forbids them, and they drift |
| PDFs made on the server | A class of 40 report cards would strain a 512 MB server |

## Risks

| Risk | Response |
|---|---|
| The two offline screens may not reopen from cache on an iPhone | Browser tests cover Chromium only. Try both screens in airplane mode on one iPhone and one Android phone before launch |
| A phone is lost or cleared with unsynced entries | Show the unsynced count everywhere. The paper receipt book remains the fallback for offline cash |
| Render describes its free workspace tier as for personal projects | Its terms mention commercial use, but ask Render before launch. The app runs on any Node host |
| B.S. month lengths for future years are predictions | Check the library against the published calendar each Chaitra |
| Free limits change | The dashboard shows email use. Check Neon's usage page monthly |

## Sources

Service limits were read on 26 December 2026.

- [Neon plans](https://neon.com/docs/introduction/plans), [Neon connection methods](https://neon.com/docs/connect/choose-connection), and [Neon regions](https://neon.com/docs/introduction/regions)
- [Resend quotas](https://resend.com/docs/knowledge-base/account-quotas-and-limits), [idempotency keys](https://resend.com/docs/dashboard/emails/idempotency-keys), and [scheduled email](https://resend.com/docs/dashboard/emails/schedule-email)
- [Better Auth rate limits](https://better-auth.com/docs/concepts/rate-limit), [admin plugin](https://better-auth.com/docs/plugins/admin), and [username plugin](https://better-auth.com/docs/plugins/username)
- [Render pricing](https://render.com/pricing), [Render free services](https://render.com/docs/free), [Cloudflare Workers limits](https://developers.cloudflare.com/workers/platform/limits/), and [Vercel terms](https://vercel.com/legal/terms)
- [Hamro Patro, 2084 Asar 1](https://www.hamropatro.com/date/2084-3-1)
- [Letter Grading Directive 2078 summary](https://www.collegenp.com/blog/letter-grading-directive-2078-classes-1-12-nepal) and [the unofficial note on the 2083 directive](https://nebgpacalculator.com/see-grading-system-nepal/)
