import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { PrismaService } from '../src/core/database/prisma.service.js';
import { AccountReconciliation } from '../src/modules/payments/application/account-reconciliation.service.js';

import { createAccount, createOrganization } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { FakeStripe } from './support/fake-stripe.js';

// Before the imports, because the environment is read as the app's modules load. Locally it's
// localhost, which Stripe can't register, so a deployed domain stands in.
vi.hoisted(() => {
  process.env.STRIPE_WALLET_DOMAIN = 'tickets.example.com';
});

describe('Apple Pay and Google Pay domains', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let stripe: FakeStripe;
  let stripeAccountId: string;

  const refresh = () => app.get(AccountReconciliation).refresh(stripeAccountId);
  const saved = async () =>
    (await prisma.paymentAccount.findUniqueOrThrow({ where: { stripeAccountId } })).walletDomain;

  beforeAll(async () => {
    stripe = new FakeStripe();
    app = await createHttpApp(stripe);
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    stripe.walletDomains = [];
    stripe.isWalletDomainRefused = false;
    stripe.isWalletDomainActive = true;
    stripeAccountId = `acct_${randomUUID()}`;

    const { id: organizationId } = await createOrganization(app, await createAccount(app));

    await prisma.paymentAccount.create({ data: { organizationId, stripeAccountId } });
  });

  afterAll(async () => {
    await app.close();
  });

  it('registers the storefront once the account can take payments, and only once', async () => {
    stripe.state = { chargesEnabled: true, payoutsEnabled: true, detailsDue: false };

    await refresh();
    await refresh();

    expect(stripe.walletDomains).toEqual([
      { accountId: stripeAccountId, domain: 'tickets.example.com' },
    ]);
    expect(await saved()).toBe('tickets.example.com');
  });

  it("waits while the account can't take payments", async () => {
    stripe.state = { chargesEnabled: false, payoutsEnabled: false, detailsDue: true };

    await refresh();

    expect(stripe.walletDomains).toEqual([]);
    expect(await saved()).toBeNull();
  });

  it("keeps the account's status when Stripe refuses the domain, and tries again next time", async () => {
    stripe.state = { chargesEnabled: true, payoutsEnabled: true, detailsDue: false };
    stripe.isWalletDomainRefused = true;

    await expect(refresh()).resolves.toBe(true);

    expect(
      await prisma.paymentAccount.findUniqueOrThrow({ where: { stripeAccountId } }),
    ).toMatchObject({ chargesEnabled: true, walletDomain: null });

    stripe.isWalletDomainRefused = false;
    await refresh();

    expect(await saved()).toBe('tickets.example.com');
  });

  it('asks Stripe again next time while Apple Pay or Google Pay is still inactive', async () => {
    stripe.state = { chargesEnabled: true, payoutsEnabled: true, detailsDue: false };
    stripe.isWalletDomainActive = false;

    await refresh();

    expect(await saved()).toBeNull();

    stripe.isWalletDomainActive = true;
    await refresh();

    expect(stripe.walletDomains).toHaveLength(2);
    expect(await saved()).toBe('tickets.example.com');
  });

  it('registers again when the storefront moves to a new domain', async () => {
    stripe.state = { chargesEnabled: true, payoutsEnabled: true, detailsDue: false };
    await prisma.paymentAccount.update({
      where: { stripeAccountId },
      data: { walletDomain: 'old.example.com' },
    });

    await refresh();

    expect(stripe.walletDomains).toHaveLength(1);
    expect(await saved()).toBe('tickets.example.com');
  });
});
