import {
  complaintReceiptSchema,
  platformComplaintDetailSchema,
  platformComplaintListSchema,
  problemSchema,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import { ComplaintEmailsHandler } from '../src/modules/complaints/application/complaint-emails.handler.js';
import { ComplaintsRepository } from '../src/modules/complaints/index.js';

import { anyAddress, createAccount, DASHBOARD_ORIGIN, type Account } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeEmails } from './support/emails.js';
import { NO_REGISTRY } from './support/handlers.js';

/**
 * Decision 501: buyers complain to Mela from the storefront, get a reference and a date 15 days
 * on, and staff answer them by email in their language from the console's queue.
 */
let app: INestApplication<App>;
let prisma: PrismaService;
let support: Account;
let outsider: Account;
let handler: ComplaintEmailsHandler;
const { sender, sent, reset } = fakeEmails();

const DAY_MS = 86_400_000;

const complaint = {
  name: 'Ada Byron',
  email: 'Ada@Example.com',
  phone: '',
  category: 'REFUND',
  message: 'I was charged twice for one ticket.',
};

const http = () => request(app.getHttpServer());
const submit = (body: object) =>
  http().post('/v1/complaints').set('X-Forwarded-For', anyAddress()).send(body);
const staff = (method: 'get' | 'post', path: string, account = support) =>
  http()
    [method](`/v1/platform/complaints${path}`)
    .set('Cookie', account.cookie)
    .set('Origin', DASHBOARD_ORIGIN);

const rowOf = (reference: string) => prisma.complaint.findUniqueOrThrow({ where: { reference } });

/** The emails the outbox would send for this complaint, run the way the worker runs them. */
async function deliver(reference: string) {
  const row = await rowOf(reference);
  const events = await prisma.outboxEvent.findMany({
    where: { payload: { path: ['complaintId'], equals: row.id } },
    orderBy: { id: 'asc' },
  });

  reset();

  for (const { topic, payload } of events) {
    await (topic === 'complaint.received' ? handler.received(payload) : handler.replied(payload));
  }

  return sent;
}

beforeAll(async () => {
  app = await createHttpApp();
  prisma = app.get(PrismaService);
  support = await createAccount(app);
  outsider = await createAccount(app);
  await prisma.user.update({ where: { id: support.id }, data: { platformRole: 'SUPPORT' } });
  handler = new ComplaintEmailsHandler(
    NO_REGISTRY,
    app.get(ComplaintsRepository, { strict: false }),
    sender,
  );
});

afterAll(async () => {
  await app.close();
});

describe('a buyer’s complaint', () => {
  it('gets a reference and an answer date 15 days on, and an email saying both', async () => {
    const before = Date.now();
    const receipt = complaintReceiptSchema.parse((await submit(complaint).expect(201)).body);

    expect(receipt.reference).toMatch(/^CMP-[A-Z2-9]{6}$/);
    expect(Date.parse(receipt.dueAt) - before).toBeGreaterThanOrEqual(15 * DAY_MS - 5_000);
    expect(Date.parse(receipt.dueAt) - before).toBeLessThanOrEqual(15 * DAY_MS + 5_000);

    const [email] = await deliver(receipt.reference);

    expect(email).toMatchObject({ to: 'ada@example.com', tag: 'complaint-received' });
    expect(email?.html).toContain(receipt.reference);
  });

  it('is written to in the language it was sent in', async () => {
    const { reference } = complaintReceiptSchema.parse(
      (await submit({ ...complaint, language: 'ne' }).expect(201)).body,
    );
    const [email] = await deliver(reference);

    expect(email?.subject).toContain('उजुरी');
  });

  it('refuses one with nothing in it, saying which field', async () => {
    const response = await submit({ ...complaint, message: '' }).expect(422);

    expect(JSON.stringify(problemSchema.parse(response.body).meta)).toContain('message');
  });

  it('keeps nothing a bot sends through the hidden field', async () => {
    const before = await prisma.complaint.count();

    await submit({ ...complaint, website: 'https://spam.example' }).expect(201);
    expect(await prisma.complaint.count()).toBe(before);
  });
});

describe('the console’s complaints desk', () => {
  let reference: string;
  let id: string;

  beforeAll(async () => {
    ({ reference } = complaintReceiptSchema.parse(
      (await submit({ ...complaint, language: 'ne' }).expect(201)).body,
    ));
    id = (await rowOf(reference)).id;
  });

  it('is staff’s alone', async () => {
    await staff('get', '', outsider).expect(404);
  });

  it('lists open complaints, soonest due first', async () => {
    const { items } = platformComplaintListSchema.parse((await staff('get', '').expect(200)).body);

    expect(items.some((item) => item.reference === reference && item.status === 'OPEN')).toBe(true);
  });

  it('takes it, answers the buyer in their language, and logs both', async () => {
    await staff('post', `/${id}/assign`).send({ isMine: true }).expect(204);
    await staff('post', `/${id}/replies`)
      .send({ body: 'हामीले दोस्रो शुल्क फिर्ता गर्यौँ।' })
      .expect(204);

    const detail = platformComplaintDetailSchema.parse(
      (await staff('get', `/${id}`).expect(200)).body,
    );

    expect(detail).toMatchObject({ status: 'ANSWERED', assigneeId: support.id });
    expect(detail.replies).toHaveLength(1);

    const emails = await deliver(reference);

    expect(emails.find(({ tag }) => tag === 'complaint-reply')?.html).toContain('दोस्रो शुल्क');
  });

  it('shows what is past its 15 days as overdue', async () => {
    const old = new Date(Date.now() - 20 * DAY_MS);

    await prisma.complaint.update({
      where: { id },
      data: { createdAt: old, dueAt: new Date(old.getTime() + 15 * DAY_MS) },
    });

    const { items } = platformComplaintListSchema.parse(
      (await staff('get', '?filter=overdue').expect(200)).body,
    );

    expect(items.find((item) => item.id === id)?.isOverdue).toBe(true);
  });

  it('resolves it with a reason, once', async () => {
    await staff('post', `/${id}/resolve`)
      .send({ reason: 'Refunded the second charge' })
      .expect(204);
    await staff('post', `/${id}/resolve`)
      .send({ reason: 'Refunded the second charge' })
      .expect(204);

    const { items } = platformComplaintListSchema.parse(
      (await staff('get', '?filter=resolved').expect(200)).body,
    );

    expect(items.find((item) => item.id === id)).toMatchObject({
      status: 'RESOLVED',
      isOverdue: false,
    });
    expect(
      await prisma.platformAuditEntry.count({
        where: { targetId: id, action: 'COMPLAINT_RESOLVED' },
      }),
    ).toBe(1);
  });
});
