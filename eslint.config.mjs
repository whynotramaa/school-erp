import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';

const forbid = (files, group, message) => ({
  files,
  rules: { 'no-restricted-imports': ['error', { patterns: [{ group, message }] }] },
});

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': 'error',
      '@typescript-eslint/ban-ts-comment': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      'no-console': 'error',
    },
  },
  forbid(['src/shared/ui/**'], ['@/features/*', '@/app/*'], 'Interface parts must not know about school features.'),
  forbid(['src/features/**/rules.ts'], ['@/shared/db*', '**/service', '**/queries', 'next/*', 'react'], 'Rules stay pure, so they can be tested alone.'),
  forbid(['src/app/**'], ['drizzle-orm*', '@/features/*/tables', '@/shared/db'], 'Pages call queries and actions, never the database.'),
  {
    files: ['src/features/accounts/components/*.tsx'],
    rules: { '@next/next/no-location-assign-relative-destination': 'off' },
  },
  { files: ['src/**/*-pdf.tsx'], rules: { 'jsx-a11y/alt-text': 'off' } },
  { files: ['src/app/api/health/route.ts'], rules: { 'no-restricted-imports': 'off' } },
  globalIgnores(['.next/**', 'next-env.d.ts', 'playwright-report/**', 'test-results/**']),
]);
