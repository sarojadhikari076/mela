import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '../src/core/database/prisma.service.js';
import { grantPlatformRole } from '../src/modules/platform-admin/application/grant-platform-role.js';

import { createAccount, type Account } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';

describe('granting a platform role from the command line', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let person: Account;

  const entries = (targetId: string) =>
    prisma.platformAuditEntry.findMany({ where: { targetId }, orderBy: { id: 'asc' } });

  beforeAll(async () => {
    app = await createHttpApp();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  it('makes someone an admin, and logs who ran it', async () => {
    person = await createAccount(app);

    const result = await grantPlatformRole(prisma, {
      email: person.email.toUpperCase(),
      role: 'ADMIN',
      operator: 'deploy',
    });

    expect(result).toEqual({ status: 'GRANTED', before: null });
    expect(await prisma.user.findUnique({ where: { id: person.id } })).toMatchObject({
      platformRole: 'ADMIN',
    });
    expect(await entries(person.id)).toEqual([
      expect.objectContaining({
        action: 'USER_PLATFORM_ROLE_CHANGED',
        actorName: 'Command line',
        actorEmail: 'deploy',
        details: { from: 'No platform access', to: 'Platform admin' },
      }),
    ]);
  });

  it('changes nothing, and logs nothing, when they already have the role', async () => {
    const result = await grantPlatformRole(prisma, {
      email: person.email,
      role: 'ADMIN',
      operator: 'deploy',
    });

    expect(result).toEqual({ status: 'UNCHANGED', before: 'ADMIN' });
    expect(await entries(person.id)).toHaveLength(1);
  });

  it('refuses an address with no account, so a typo grants nothing', async () => {
    const result = await grantPlatformRole(prisma, {
      email: 'nobody@example.com',
      role: 'ADMIN',
      operator: 'deploy',
    });

    expect(result).toEqual({ status: 'NO_ACCOUNT' });
  });

  it('refuses a disabled account', async () => {
    const disabled = await createAccount(app);

    await prisma.user.update({ where: { id: disabled.id }, data: { disabledAt: new Date() } });

    const result = await grantPlatformRole(prisma, {
      email: disabled.email,
      role: 'SUPPORT',
      operator: 'deploy',
    });

    expect(result).toEqual({ status: 'DISABLED' });
    expect(await prisma.user.findUnique({ where: { id: disabled.id } })).toMatchObject({
      platformRole: null,
    });
  });
});
