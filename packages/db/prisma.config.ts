import { existsSync } from 'node:fs';
import path from 'node:path';
import { loadEnvFile } from 'node:process';

import { defineConfig } from 'prisma/config';

const rootEnvFile = path.resolve(import.meta.dirname, '../../.env');

if (existsSync(rootEnvFile)) {
  loadEnvFile(rootEnvFile);
}

export default defineConfig({
  schema: 'prisma/schema',
  migrations: { path: 'prisma/migrations' },
  datasource: {
    // Migrations need a direct connection: they can't run through a transaction-mode pooler.
    // `prisma generate` needs no database, so a missing URL only fails commands that connect.
    url: process.env.DIRECT_DATABASE_URL ?? '',
  },
});
