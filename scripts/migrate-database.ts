import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Client } from 'pg';
import { defaultGradeBands, defaultSchool } from '../src/features/school/defaults';

const appendOnlyTables = [
  'audit_logs',
  'invoices',
  'invoice_lines',
  'ledger_entries',
  'one_off_charges',
  'payment_allocations',
  'payments',
  'receipts',
  'reversals',
];

const deletableTables = [
  'account',
  'advance_recoveries',
  'exam_subjects',
  'guardian_invites',
  'guardians',
  'holidays',
  'login_attempts',
  'marks',
  'payroll_items',
  'session',
  'teacher_assignments',
  'verification',
];

export async function migrateDatabase(ownerUrl: string, runtimeUrl: string): Promise<void> {
  const runtime = new URL(runtimeUrl);
  const client = new Client({ connectionString: ownerUrl });
  await client.connect();
  try {
    await migrate(drizzle(client), { migrationsFolder: './migrations' });
    const role = client.escapeIdentifier(decodeURIComponent(runtime.username));
    const password = client.escapeLiteral(decodeURIComponent(runtime.password));
    const existing = await client.query('select 1 from pg_roles where rolname = $1', [
      decodeURIComponent(runtime.username),
    ]);
    await client.query('begin');
    await client.query(`${existing.rowCount ? 'alter' : 'create'} role ${role} login password ${password}`);
    await client.query(`grant usage on schema public to ${role}`);
    await client.query(`revoke all on all tables in schema public from ${role}`);
    await client.query(`grant select, insert, update on all tables in schema public to ${role}`);
    await client.query(`revoke update on ${appendOnlyTables.join(', ')} from ${role}`);
    await client.query(`grant update (first_printed_at) on receipts to ${role}`);
    await client.query(`grant delete on ${deletableTables.join(', ')} to ${role}`);
    await client.query(
      `insert into settings (id, school_name, address, grade_bands) values (1, $1, $2, $3) on conflict do nothing`,
      [defaultSchool.schoolName, defaultSchool.address, JSON.stringify(defaultGradeBands)],
    );
    await client.query(
      `insert into fee_heads (name, kind) values
        ('Tuition', 'tuition'), ('Transport', 'transport'), ('Admission', 'admission'),
        ('Exam', 'exam'), ('Previous dues', 'previous')
       on conflict do nothing`,
    );
    await client.query('commit');
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    await client.end();
  }
}
