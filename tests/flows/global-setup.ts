import { execFileSync } from 'node:child_process';
import { Client } from 'pg';
import { adminUrl, flowEnvironment } from './environment';

const run = (script: string) =>
  execFileSync('pnpm', ['exec', 'tsx', script], { env: { ...process.env, ...flowEnvironment }, stdio: ['ignore', 'ignore', 'inherit'] });

export default async function prepare() {
  const client = new Client({ connectionString: adminUrl });
  await client.connect();
  await client.query('drop database if exists kyambridge_flows with (force)');
  await client.query('create database kyambridge_flows');
  await client.end();
  run('scripts/migrate.ts');
  run('scripts/sample-data.ts');
}
