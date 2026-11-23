/**
 * Gives an existing account a platform role, which is how a new deployment gets its first admin.
 *
 *   pnpm platform:grant someone@example.com ADMIN
 *   node dist/grant-platform-role.js someone@example.com SUPPORT    (inside the API image)
 *
 * The person signs up in the dashboard first. Everything after that is done in the console.
 */
import { userInfo } from 'node:os';

import { PLATFORM_ROLES } from '@mela/contracts';
import { createDatabaseAdapter, PrismaClient } from '@mela/db';
import { z } from 'zod';

import { grantPlatformRole } from './modules/platform-admin/application/grant-platform-role.js';

const argsSchema = z.tuple([z.email(), z.enum(PLATFORM_ROLES)]);
const parsed = argsSchema.safeParse(process.argv.slice(2));

if (!parsed.success) {
  console.error(`Usage: grant-platform-role <email> <${PLATFORM_ROLES.join('|')}>`);
  process.exit(2);
}

const [email, role] = parsed.data;
const databaseUrl = z.url().parse(process.env.DATABASE_URL);
const prisma = new PrismaClient({ adapter: createDatabaseAdapter(databaseUrl) });
const operator = process.env.GRANTED_BY ?? userInfo().username;

const MESSAGES = {
  GRANTED: `${email} is now ${role}.`,
  UNCHANGED: `${email} already has ${role}. Nothing changed.`,
  NO_ACCOUNT: `No account uses ${email}. Sign up in the dashboard first, then run this again.`,
  DISABLED: `${email} is disabled. Enable it first.`,
  NO_SIGN_IN_METHOD: `${email} signs in only with a code. They set a password in the dashboard first.`,
} as const;

try {
  const result = await grantPlatformRole(prisma, { email, role, operator });
  const succeeded = result.status === 'GRANTED' || result.status === 'UNCHANGED';

  (succeeded ? console.log : console.error)(MESSAGES[result.status]);
  process.exitCode = succeeded ? 0 : 1;
} finally {
  await prisma.$disconnect();
}
