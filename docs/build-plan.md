# Kyambridge school ERP build plan

Follow this plan from top to bottom. Each unit is one pull request with one check. The design behind each unit is in [architecture.md](architecture.md).

## Status

The code for stages 1 to 6 is written, and so are the guides, the backup job, and the restore script. The rest needs the school, a real phone, or an account.

| Left to do | Who | Unit |
|---|---|---|
| Create the GitHub and Render accounts in the school's name, then deploy | School, developer | 1.8, 7.1 |
| Open both offline screens in airplane mode on an iPhone and an Android phone | Developer | 1.3 |
| Try the QR scanner with a printed card and the office camera | School | 5.2 |
| Schedule and cancel one real absence email | Developer | 3.4 |
| Compare one month of reports with figures worked out by hand | Accountant | 5.4 |
| Answer the questions in [Decisions the school must confirm](architecture.md#decisions-the-school-must-confirm) | Principal | 4, 5, 6 |
| Import students and opening balances, then approve the fee table | Admin, Principal | 7.4 |
| Run one week beside the paper register | Teachers | 7.5 |
| Buy a licence for the Haffer XH typeface, or replace it | School | 7.1 |

## Rules for every unit

- Finish and check a unit before you start the next one.
- Run lint, the type check, and the unit's tests once at the end.
- For login, money, and deletion, also run the path once on invented data and save the result in the pull request.
- For a new screen, look at it once at phone and desktop size, in light and dark.
- Do not deploy to production before stage 7.

## Stage 1. Base

| Unit | Build | Done when |
|---|---|---|
| 1.1 Project | Next.js, strict TypeScript, Tailwind, shadcn/ui, folder layout, lint rules, comment check, CI, Docker Postgres | CI fails on a comment, an `any`, and a database import from a page |
| 1.2 Design source | `DESIGN.md` with type, spacing, colour, status colours, and form and table patterns | One sample page uses every pattern |
| 1.3 Offline test | A throwaway page on a temporary HTTPS address, that reads IndexedDB | The page reopens in airplane mode on one iPhone and one Android phone. **Stop and revise the offline design if it does not** |
| 1.4 Calendar and money | `shared/calendar`, `shared/money` | Tests pass for every B.S. year boundary from 2080 to 2090 and the three pinned dates |
| 1.5 Database | Pool, transaction helper, both database roles, migrations, numbering | An `UPDATE` on `audit_logs` is refused, and concurrent numbering has no gaps or repeats |
| 1.6 Login | Better Auth with no public auth route, account screens, forced password change, login limits | Sign-up over HTTP returns 404, a disabled user's next request fails, and the sixth wrong password is blocked |
| 1.7 Access and audit | `Actor`, permission table, `action` wrapper, `audit` | The role and permission test table passes |
| 1.8 Staging | Render, Neon, Resend, and GitHub accounts in the school's name, a staging site with invented data | Staging opens on a phone over HTTPS |
| 1.9 School settings | Years, classes, sections, holidays, starting settings | The Admin can enter the brief's starting values with no developer |

## Stage 2. Students

Confirm the school's domain and verify it in Resend before unit 2.4. Units 2.1 to 2.3 can start without it.

| Unit | Build | Done when |
|---|---|---|
| 2.1 Profiles | Students, families of one, enrollments, guardians | A duplicate roll number is refused with a clear message |
| 2.2 Siblings | Matching, side-by-side review, hand linking, audit | A rejected child is never suggested again, even after a name edit |
| 2.3 Import and export | `.xlsx` and `.csv` in the browser, preview, row errors, duplicates | Importing 400 invented rows twice creates 400 students |
| 2.4 Parent invites | Notification service with immediate sending, invite pages | A used, expired, or cancelled link fails, and two parents see the same children |
| 2.5 Promotion | Year-end move to new enrollments | Last year's records still open after promotion |

## Stage 3. Attendance

| Unit | Build | Done when |
|---|---|---|
| 3.1 Marking | Roll-order list, red "Absent" rows, totals, lock | A class of 40 takes under one minute on a phone |
| 3.2 Queue and sync | IndexedDB queue, `/api/sync`, status labels, sign-out rules, Admin submission of stuck entries | Sending one entry five times creates one session |
| 3.3 Corrections and review | Admin correction with a reason, conflict review | The original value is in the audit log |
| 3.4 Delayed emails | Scheduling, cancelling, `deliver`, sweep, webhook | Every row in the corrections table has a test. A cancel that times out is finished by the sweep. A real test email is cancelled within the hour |
| 3.5 Email screen | Sent, cancelled, failed, held, and unknown lists, missing addresses, quota warning | The warning appears at 80 |

## Stage 4. Fees

Do not issue a real invoice until the Principal approves the fee table.

| Unit | Build | Done when |
|---|---|---|
| 4.1 Rates | Heads, rates, one-off charges, approval | Changing a rate clears the approval |
| 4.2 Waiver | `chooseWaivedStudent` | Tests cover twins, a full tie, joining, leaving, four siblings, and a missing birth date |
| 4.3 Ledger and invoices | `postEntries`, invoice preview and run | A second run adds nothing, and the sample family totals ₹3,700 |
| 4.4 Payments | Allocation, credit, reversal | Tests cover part payment, overpayment, reversal after credit was used, and reversal of a paid charge. The balance property test passes |
| 4.5 Receipts | A5 and A6 layouts, "Copy", cancelled receipts | A family of five with long names prints at both sizes without cut-off text |
| 4.6 Offline payments | The payment entry type in the queue | One payment sent five times creates one receipt, a changed balance leaves credit, and sign-out is refused while a payment waits |
| 4.7 Opening balances | Import of old dues and advances | Totals match the school's own list, and collections reports leave them out |

## Stage 5. Money out

| Unit | Build | Done when |
|---|---|---|
| 5.1 Expenses | Entries, categories, bill photo | A photo from a phone is stored under 200 KB |
| 5.2 Staff check-in | QR cards, office scanner, entry by hand | A replaced card stops working |
| 5.3 Payroll | Leave decisions, advances, draft, approval, lock | A day with no scan appears as undecided and blocks approval. An advance cannot be recovered beyond its amount |
| 5.4 Dashboard and reports | Daily and monthly cash flow, profit and loss | Both reports match figures worked out by hand for one sample month |

## Stage 6. Exams

Get the school's answers on the grading directive and the GPA method before unit 6.3.

| Unit | Build | Done when |
|---|---|---|
| 6.1 Setup | Terms, subjects, marks for theory and practical | Subjects can differ between classes |
| 6.2 Marks entry | Phone grid, saved drafts, submit | Absent and zero stay different after a reload |
| 6.3 Results | Grades, GPA, rank, publish, versions | Tests cover each band edge, ties, NG, and a missed exam. A parent cannot open an unpublished result. One corrected mark updates every rank it affects |
| 6.4 Report cards | A4 PDF, one student or a class | A class of 40 downloads as one file on an office PC |

## Stage 7. Launch

| Unit | Do | Done when |
|---|---|---|
| 7.1 Production | Production site, database, and secrets, and account ownership passed to the school | Gopal Jha can sign in to Render, Neon, Resend, GitHub, and the domain |
| 7.2 Backups | Nightly encrypted dump | A dump is restored to an empty database, and its student count and ledger total match. Done with invented data on 26 December 2026 |
| 7.3 Access review | Try each role's restricted URLs, actions, and sync entries on staging | Every attempt is refused |
| 7.4 Real data | Import students and opening balances, confirm siblings, approve the fee table | The Principal signs off the class lists and the opening totals |
| 7.5 Trial | One week of real attendance, with the paper register kept beside it | The two records match for the week |
| 7.6 Handover | README, one guide per role, training | Each role completes its main task without help. The 60 days of support start |

## Where each acceptance item is checked

| Item from the brief | Unit |
|---|---|
| A class of 40 in under one minute | 3.1 |
| A correction within the hour stops the email | 3.4 |
| Restricted records cannot be opened by changing a URL or request | 1.7, 7.3 |
| Offline attendance and payments sync once | 3.2, 4.6 |
| Sample family totals ₹3,700 | 4.3 |
| Twins, leaving, part payment, overpayment, reversal | 4.2, 4.4 |
| A5 and A6 receipts print in full | 4.5 |
| B.S. and A.D. dates convert across year ends | 1.4 |
| A backup has been restored | 7.2 |
| Lint, types, and tests pass with no comments | 1.1, then every unit |
