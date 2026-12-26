# Kyambridge school ERP

One app for the Admin, the Accountant, teachers, and parents of Kyambridge Potential Pathsala. It handles students, attendance, fees, expenses, payroll, exams, and the emails that go to parents. **Take attendance** and **Collect fees** also work without internet.

- [Architecture](docs/architecture.md) explains the data model and the money rules.
- [Build plan](docs/build-plan.md) lists every unit and what is left before launch.
- [Design system](DESIGN.md) covers colours, spacing, charts, and components.
- Guides for users: [Admin](docs/guides/admin.md), [Accountant](docs/guides/accountant.md), [teacher](docs/guides/teacher.md), [parent](docs/guides/parent.md).

## Run it on your computer

You need Node 24 or later, pnpm 12, and Docker.

1. Install the packages with `pnpm install`.
2. Start the database with `docker compose up -d`.
3. Copy `.env.example` to `.env`.
4. Set `BETTER_AUTH_SECRET` in `.env` to the output of `openssl rand -base64 32`.
5. Create the tables with `pnpm db:migrate`.
6. Load an invented school with `pnpm db:sample`.
7. Start the app with `pnpm dev`, then open `http://localhost:3000`.

For a full school instead, run `pnpm db:school` in step 6. It invents about 340 students with siblings, guardians, staff, attendance, fees, payroll and exams from the start of the school year to today, and takes a few minutes. The sign-in names are the same.

The sample command prints four sign-in names and one password. Both commands refuse to run on a database that already has accounts.

With `EMAIL_PROVIDER=log`, the app sends no email. The service worker runs in production builds only, so test offline work with `pnpm build` and `pnpm start`.

## Commands

| Command | Use |
|---|---|
| `pnpm check` | Types, lint, import rules, and the rule against comments |
| `pnpm test` | Rule tests, and service tests against the Docker database |
| `pnpm test:flows` | A production build, then five phone-size browser flows |
| `pnpm db:generate` | Write a migration after you change a `tables.ts` file |
| `pnpm db:migrate` | Apply new migrations |
| `pnpm db:school` | Fill an empty local database with a full invented school year |
| `pnpm admin:create <email> <full name>` | Create the first Admin in an empty database |

The browser flows need Chromium. Install it with `pnpm exec playwright install chromium`, or set `CHROMIUM_PATH` to a browser that you already have.

## Settings

| Variable | Value |
|---|---|
| `DATABASE_OWNER_URL` | Direct connection for the owner role. Migrations and backups use it |
| `DATABASE_URL` | Connection for the `app_runtime` role. The first migration creates this role with the password in the URL |
| `BETTER_AUTH_SECRET` | Random text that signs sessions. A new value signs everyone out |
| `APP_URL` | Public address of the app. Links in emails use it |
| `EMAIL_PROVIDER` | `log` turns sending off. Leave it out in production |
| `EMAIL_FROM` | Sender name and address on a domain verified in Resend. `render.yaml` sets `School ERP <otp@ramaa.tech>`. Change it there when the school verifies its own domain |
| `RESEND_API_KEY` | Key from Resend |
| `RESEND_WEBHOOK_SECRET` | Signing secret of the Resend webhook |
| `CLIENT_IP_HEADER` | Header that holds the visitor's address. On Render it is `cf-connecting-ip`. The limit on sign-ins for each address needs it |

Do not commit `.env` or `.env.neon`. Git ignores both.

## Put it online

`render.yaml` describes one Render web service in Singapore. The database is Neon Postgres in the same region.

1. Push this folder to a private GitHub repository.
2. In Render, create a Blueprint from the repository.
3. Fill in the values that Render asks for. `APP_URL` is the `https` address of the app.
4. Deploy. Render runs `pnpm db:migrate` before each new version starts.
5. In Resend, add a webhook that points to `<APP_URL>/api/resend-webhook`. Select the delivered, bounced, failed, complained, and suppressed events, then copy its secret to `RESEND_WEBHOOK_SECRET`.
6. Set `DATABASE_URL` and `DATABASE_OWNER_URL` to the production database in your terminal, then run `pnpm admin:create`. It prints a password that works until the first sign-in.
7. Sign in and follow the [first setup in the Admin guide](docs/guides/admin.md#set-up-the-school).

## Back up and restore

`.github/workflows/backup.yml` makes an encrypted copy of the database at 2:00 every night, Nepal time. GitHub keeps each copy for 90 days. Add two repository secrets, `DATABASE_OWNER_URL` and `BACKUP_PASSPHRASE`. Keep the passphrase on paper in the school safe as well, because nobody can open a backup without it.

To restore a copy, you need `openssl` and the PostgreSQL 18 client tools, `psql` and `pg_restore`.

1. Download the backup from the **Nightly backup** run in GitHub, and unzip it.
2. Create an empty database.
3. Set `RESTORE_DATABASE_URL` to that database and `BACKUP_PASSPHRASE` to the passphrase.
4. Run `bash scripts/restore.sh <file>`.
5. Compare the student count, receipt count, and ledger total that it prints with the live database.
6. Run `pnpm db:migrate` with `DATABASE_OWNER_URL` and `DATABASE_URL` set to the new database. The backup leaves out access rights, and this command puts them back.

The script refuses a database that already has tables, so it cannot overwrite live data. Restore one copy each term to prove that the backups open.
