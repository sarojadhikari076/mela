import {
  organizerCheckListSchema,
  organizerCheckSchema,
  preparedDocumentSchema,
  problemSchema,
  staffOrganizerCheckSchema,
  type OrganizerCheck,
  type SaveOrganizerCheck,
  type VerificationDocumentKind,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import {
  addMember,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { photo } from './support/images.js';

/**
 * Decision 464: before Mela pays an organiser rupees, staff check who they are and where the money
 * goes. The owner fills it in and sends it; staff approve, ask for changes or refuse; and any later
 * change to an approved check sends it back to them.
 */
let app: INestApplication<App>;
let prisma: PrismaService;
let staff: Account;

const DETAILS: SaveOrganizerCheck = {
  kind: 'INDIVIDUAL',
  legalName: 'Pemba Lama',
  panNumber: '301234567',
  registrationNumber: '',
  address: 'Jhamsikhel Road, Lalitpur',
  phone: '+9779812345678',
  bankName: 'Nabil Bank',
  bankBranch: 'Pulchowk',
  accountName: 'Pemba Lama',
  accountNumber: '00101234567890',
};

type Organiser = { owner: Account; id: string };

const call = (account: Account, method: 'get' | 'post' | 'put', path: string) =>
  request(app.getHttpServer())
    [method](`/v1${path}`)
    .set('Cookie', account.cookie)
    .set('Origin', DASHBOARD_ORIGIN);
const asOwner = ({ owner, id }: Organiser, method: 'get' | 'post' | 'put', path = '') =>
  call(owner, method, `/organizations/${id}/payout-check${path}`);

async function organiser(): Promise<Organiser> {
  const owner = await createAccount(app);
  const { id } = await createOrganization(app, owner, 'NPR');

  return { owner, id };
}

async function check(who: Organiser): Promise<OrganizerCheck> {
  return organizerCheckSchema.parse((await asOwner(who, 'get').expect(200)).body);
}

/** Saves from the version the owner last read, as the form does, and expects `status`. */
async function save(who: Organiser, body: Partial<SaveOrganizerCheck> = {}, status = 200) {
  const { version } = await check(who);

  return asOwner(who, 'put')
    .set('If-Match', String(version))
    .send({ ...DETAILS, ...body })
    .expect(status);
}

/** Through storage, as a browser does: a signed link, the file, then the API checks it arrived. */
async function upload(who: Organiser, kind: VerificationDocumentKind) {
  const file = await photo(80, 60);
  const prepared = preparedDocumentSchema.parse(
    (
      await asOwner(who, 'post', '/documents')
        .send({ kind, fileName: `${kind}.jpg`, contentType: 'image/jpeg', sizeBytes: file.length })
        .expect(201)
    ).body,
  );
  const stored = await fetch(prepared.uploadUrl, {
    method: 'PUT',
    headers: prepared.uploadHeaders,
    body: file,
  });

  expect(stored.ok).toBe(true);
  await asOwner(who, 'post', `/documents/${prepared.id}/confirm`).expect(200);
}

async function ready(): Promise<Organiser> {
  const who = await organiser();

  await save(who);

  for (const kind of ['IDENTITY', 'PAN_CERTIFICATE', 'BANK_PROOF'] as const) {
    await upload(who, kind);
  }

  return who;
}

const decide = (who: Organiser, decision: string, note = '') =>
  call(staff, 'post', `/platform/organizer-checks/${who.id}/decision`).send({ decision, note });

beforeAll(async () => {
  app = await createHttpApp();
  prisma = app.get(PrismaService);
  staff = await createAccount(app);
  await prisma.user.update({ where: { id: staff.id }, data: { platformRole: 'ADMIN' } });
});

afterAll(async () => {
  await app.close();
});

describe("the owner's side", () => {
  it('starts as a draft that names everything still to do', async () => {
    const view = await check(await organiser());

    expect(view).toMatchObject({ status: 'DRAFT', canBePaid: false, version: 0 });
    expect(view.missing).toContain('panNumber');
    expect(view.missing).toContain('document:BANK_PROOF');
  });

  it('keeps the account number sealed, and only ever shows its last four', async () => {
    const who = await organiser();

    await save(who);

    const row = await prisma.organizerVerification.findUniqueOrThrow({
      where: { organizationId: who.id },
    });
    const view = await check(who);

    expect(row.accountNumberSealed).not.toContain('00101234567890');
    expect(row.accountNumberSealed?.startsWith('v1.')).toBe(true);
    expect(view.accountNumberLast4).toBe('7890');
    expect(JSON.stringify(view)).not.toContain('00101234567890');
  });

  it("refuses a save made from an old copy, so two people can't overwrite each other", async () => {
    const who = await organiser();

    await save(who);

    const refused = await asOwner(who, 'put').set('If-Match', '1').send(DETAILS).expect(409);

    expect(problemSchema.parse(refused.body).code).toBe('ORGANIZER_CHECK_EDIT_CONFLICT');
  });

  it('refuses a PAN that is not nine digits', async () => {
    await save(await organiser(), { panNumber: '12345' }, 422);
  });

  it("won't confirm a document storage never received", async () => {
    const who = await organiser();
    const prepared = preparedDocumentSchema.parse(
      (
        await asOwner(who, 'post', '/documents')
          .send({
            kind: 'IDENTITY',
            fileName: 'id.pdf',
            contentType: 'application/pdf',
            sizeBytes: 900,
          })
          .expect(201)
      ).body,
    );
    const refused = await asOwner(who, 'post', `/documents/${prepared.id}/confirm`).expect(409);

    expect(problemSchema.parse(refused.body).code).toBe('DOCUMENT_NOT_UPLOADED');
  });

  it('refuses to send a check with anything missing, and says what', async () => {
    const who = await organiser();

    await save(who);

    const refused = await asOwner(who, 'post', '/submit').expect(422);

    expect(problemSchema.parse(refused.body).meta).toMatchObject({
      missing: ['document:IDENTITY', 'document:PAN_CERTIFICATE', 'document:BANK_PROOF'],
    });
  });

  it('sends a complete check to staff', async () => {
    const who = await ready();
    const sent = organizerCheckSchema.parse(
      (await asOwner(who, 'post', '/submit').expect(200)).body,
    );

    expect(sent).toMatchObject({ status: 'SUBMITTED', missing: [] });
    expect(sent.submittedAt).not.toBeNull();
  });

  it("is the owner's alone to change, and admins' and finance's to read", async () => {
    const who = await organiser();
    const finance = await createAccount(app);
    const door = await createAccount(app);

    await addMember(app, who.id, finance, 'finance');
    await addMember(app, who.id, door, 'door_staff');

    await call(finance, 'get', `/organizations/${who.id}/payout-check`).expect(200);
    await call(finance, 'put', `/organizations/${who.id}/payout-check`)
      .set('If-Match', '0')
      .send(DETAILS)
      .expect(403);
    await call(door, 'get', `/organizations/${who.id}/payout-check`).expect(403);
  });
});

describe("staff's side", () => {
  it('lists checks waiting, and not drafts', async () => {
    const waiting = await ready();
    const draft = await organiser();

    await asOwner(waiting, 'post', '/submit').expect(200);
    await save(draft);

    const list = organizerCheckListSchema.parse(
      (
        await call(staff, 'get', '/platform/organizer-checks?status=SUBMITTED&pageSize=100').expect(
          200,
        )
      ).body,
    );
    const ids = list.items.map(({ organization }) => organization.id);

    expect(ids).toContain(waiting.id);
    expect(ids).not.toContain(draft.id);
  });

  it('gives each document behind a short link, and the account number only on purpose', async () => {
    const who = await ready();
    const detail = staffOrganizerCheckSchema.parse(
      (await call(staff, 'get', `/platform/organizer-checks/${who.id}`).expect(200)).body,
    );

    expect(detail.documents).toHaveLength(3);
    expect((await fetch(detail.documents[0]?.url ?? '')).ok).toBe(true);

    const revealed = await call(
      staff,
      'post',
      `/platform/organizer-checks/${who.id}/reveal-account`,
    ).expect(200);

    expect(revealed.body).toEqual({ accountNumber: '00101234567890' });
    expect(
      await prisma.platformAuditEntry.count({
        where: { action: 'ORGANIZER_ACCOUNT_REVEALED', targetId: who.id },
      }),
    ).toBe(1);
  });

  it('approves a waiting check, which then can be paid', async () => {
    const who = await ready();

    await asOwner(who, 'post', '/submit').expect(200);
    await decide(who, 'APPROVE').expect(200);

    expect(await check(who)).toMatchObject({ status: 'APPROVED', canBePaid: true });
  });

  it('asks for changes with a note the owner sees, and the owner sends it again', async () => {
    const who = await ready();

    await asOwner(who, 'post', '/submit').expect(200);
    await decide(who, 'REQUEST_CHANGES', 'The cheque is blurred. Send a clearer copy.').expect(200);

    expect(await check(who)).toMatchObject({
      status: 'CHANGES_REQUESTED',
      reviewNote: 'The cheque is blurred. Send a clearer copy.',
    });

    await upload(who, 'BANK_PROOF');
    await asOwner(who, 'post', '/submit').expect(200);
  });

  it('needs a reason to ask for changes or refuse', async () => {
    const who = await ready();

    await asOwner(who, 'post', '/submit').expect(200);
    await decide(who, 'REJECT').expect(422);
  });

  it('decides only a check that is waiting', async () => {
    const who = await organiser();

    await save(who);

    const refused = await decide(who, 'APPROVE').expect(409);

    expect(problemSchema.parse(refused.body).code).toBe('ORGANIZER_CHECK_NOT_WAITING');
  });

  it('sends an approved check back to staff when its bank account changes', async () => {
    const who = await ready();

    await asOwner(who, 'post', '/submit').expect(200);
    await decide(who, 'APPROVE').expect(200);
    await save(who, { accountNumber: '99887766554433' });

    expect(await check(who)).toMatchObject({
      status: 'SUBMITTED',
      canBePaid: false,
      accountNumberLast4: '4433',
    });
  });

  it('keeps a refused check as it is', async () => {
    const who = await ready();

    await asOwner(who, 'post', '/submit').expect(200);
    await decide(who, 'REJECT', 'The documents do not match the name given.').expect(200);

    const refused = await save(who, {}, 409);

    expect(problemSchema.parse(refused.body).code).toBe('ORGANIZER_CHECK_REFUSED');
  });

  it("answers someone who isn't staff as if the queue weren't there", async () => {
    const outsider = await createAccount(app);

    await call(outsider, 'get', '/platform/organizer-checks').expect(404);
  });

  it('lets support read the queue but not decide or open an account number', async () => {
    const support = await createAccount(app);
    const who = await ready();

    await prisma.user.update({ where: { id: support.id }, data: { platformRole: 'SUPPORT' } });
    await asOwner(who, 'post', '/submit').expect(200);

    await call(support, 'get', `/platform/organizer-checks/${who.id}`).expect(200);
    await call(support, 'post', `/platform/organizer-checks/${who.id}/decision`)
      .send({ decision: 'APPROVE', note: '' })
      .expect(403);
    await call(support, 'post', `/platform/organizer-checks/${who.id}/reveal-account`).expect(403);
  });
});
