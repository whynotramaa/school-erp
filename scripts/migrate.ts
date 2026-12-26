import { requireEnvironment } from './environment';
import { migrateDatabase } from './migrate-database';

await migrateDatabase(requireEnvironment('DATABASE_OWNER_URL'), requireEnvironment('DATABASE_URL'));
process.stdout.write('Database is up to date.\n');
