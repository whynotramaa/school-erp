import { Client } from 'pg';
import { migrateDatabase } from '../../scripts/migrate-database';
import { adminUrl, ownerUrl, runtimeUrl } from './database';

export default async function prepare() {
  const client = new Client({ connectionString: adminUrl });
  await client.connect();
  await client.query('drop database if exists kyambridge_test with (force)');
  await client.query('create database kyambridge_test');
  await client.end();
  await migrateDatabase(ownerUrl, runtimeUrl);
}
