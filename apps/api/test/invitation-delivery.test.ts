import type { HouseholdView } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { createAccount, type Account } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeEmails } from './support/emails.js';
import { fakeSms, type FakeSms } from './support/fake-sms.js';
import { FamilyDesk } from './support/family-desk.js';
import { familyCodeHandler, occasionCodeHandler } from './support/handlers.js';
import { anAddress, InvitationDesk, keyOf } from './support/invitation-desk.js';
import { OccasionDoor } from './support/occasion-door.js';
import { BookingDesk, type Venue } from './support/venue-bookings.js';

/**
 * The worker's delivery of a household's invitation (ADR 0015) when no Mela account reaches it:
 * by email to its address, with its own link; else by text to its mobile, only on a palace's plan
 * (decision 738), so a mobile alone at home is sent nothing. Each is delivered once, and only
 * while the function is still to come.
 */
let app: INestApplication<App>;
let sms: FakeSms;
let occasionCodes: ReturnType<typeof occasionCodeHandler>;
let familyCodes: ReturnType<typeof familyCodeHandler>;
let owner: Account;
let venue: Venue;
const door = new OccasionDoor({ app: () => app, sms: () => sms, handler: () => occasionCodes });
const desk = new InvitationDesk({ app: () => app, door });
const venues = new BookingDesk({ app: () => app, owner: () => owner, venue: () => venue });
const family = new FamilyDesk({
  app: () => app,
  sms: () => sms,
  handler: () => familyCodes,
  desk: venues,
  venue: () => venue,
  owner: () => owner,
});
const { newMobile } = door;
const { puja, add, sent, deliver, deliverJob, householdOn, howSent, emailsTo, emails } = desk;

beforeAll(async () => {
  sms = fakeSms();
  app = await createHttpApp(undefined, undefined, { sms: sms.sender });
  occasionCodes = occasionCodeHandler(app, fakeEmails().sender, sms.sender);
  familyCodes = familyCodeHandler(app, fakeEmails().sender, sms.sender);
  owner = await createAccount(app);
  venue = await venues.createVenue(owner);
});

beforeEach(() => {
  emails.reset();
});

afterAll(async () => {
  await app.close();
});

/** Texts that carry this household's own link. */
const textsOf = ({ link }: HouseholdView) =>
  sms.sent.filter(({ text }) => text.includes(keyOf(link)));

describe('an invitation no Mela account reaches (ADR 0015)', () => {
  it('is emailed, with the household’s own link, to its address', async () => {
    const { token, occasionId } = await puja();
    const address = anAddress();
    const rai = await add(token, occasionId, { phone: newMobile(), email: address });

    await sent(token, occasionId);
    await deliver(occasionId);

    const [email, ...more] = emailsTo(address);

    expect(more).toEqual([]);
    expect(rai.link).toMatch(/\/i\/[\w-]+#[\w-]{16}$/);
    expect(email).toMatchObject({ tag: 'function-invitation' });
    expect(email?.text).toContain(rai.link);
    expect(email?.html).toContain(rai.link);
    expect(textsOf(rai)).toEqual([]);
    expect(await householdOn(token, occasionId, rai.id)).toMatchObject({
      sent: { at: expect.any(String) as string, via: 'EMAIL' },
      textedAt: null,
    });
  });

  it('sends a mobile alone at home nothing, as Mela texts only on a palace’s plan', async () => {
    const { token, occasionId } = await puja();
    const thapa = await add(token, occasionId, { phone: newMobile() });

    // A job the worker meets for one all the same, as one queued while an account still had it.
    await deliverJob({ occasionId, householdId: thapa.id, sentAfter: null });

    expect(textsOf(thapa)).toEqual([]);
    expect(emails.sent).toEqual([]);
    expect(await howSent(thapa.id)).toEqual({ invitedAt: null, invitedVia: null });
  });

  it('texts a mobile alone at a palace, as the venue’s text on its plan', async () => {
    const host = newMobile();
    const booking = await family.heldFor(host);
    const token = await family.prove(host);
    const mobile = newMobile();
    const thapa = await add(token, booking.id, { phone: mobile });

    expect(await sent(token, booking.id)).toEqual({ queued: 1, unreachable: 0 });
    await deliver(booking.id);

    const texts = sms.sent.filter(({ to }) => to === family.e164(mobile));

    expect(texts).toHaveLength(1);
    expect(texts[0]?.text).toContain(thapa.link.replace(/^https?:\/\//, ''));

    const household = await householdOn(token, booking.id, thapa.id);

    expect(household?.sent?.via).toBe('SMS');
    expect(household?.textedAt).toBe(household?.sent?.at);
  });
});

describe('delivering an invitation once (ADR 0015)', () => {
  it('sends a job delivered twice once', async () => {
    const { token, occasionId } = await puja();
    const address = anAddress();
    const rai = await add(token, occasionId, { email: address });

    await sent(token, occasionId);

    const [job] = await deliver(occasionId);
    const first = await howSent(rai.id);

    await deliverJob(job);

    expect(emailsTo(address)).toHaveLength(1);
    expect(first).toMatchObject({ invitedVia: 'EMAIL' });
    expect(await howSent(rai.id)).toEqual(first);
  });

  it('sends nothing for a function called off after it was queued', async () => {
    const { token, occasionId } = await puja();
    const address = anAddress();
    const rai = await add(token, occasionId, { email: address });

    expect(await sent(token, occasionId)).toEqual({ queued: 1, unreachable: 0 });
    await door.as(token).send('post', `/${occasionId}/cancel`).expect(200);
    await deliver(occasionId);

    expect(emailsTo(address)).toEqual([]);
    expect(await howSent(rai.id)).toEqual({ invitedAt: null, invitedVia: null });
  });
});
