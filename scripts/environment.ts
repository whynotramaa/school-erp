import { existsSync } from 'node:fs';

if (existsSync('.env')) process.loadEnvFile('.env');

export function requireEnvironment(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}
