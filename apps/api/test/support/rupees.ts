import { randomUUID } from 'node:crypto';

import { createdCheckoutSchema, type CreatedCheckout, type Language } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';

import { PrismaService } from '#core/database/prisma.service.js';

import { createAccount, createOrganization, DASHBOARD_ORIGIN, type Account } from './accounts.js';
import { buyerPayload, eventPayload, ticketTypePayload } from './payloads.js';

/** Rs 1,500 with Nepal's 5% passed on, in paisa. */
const TICKET_MINOR = 150_000;
export const BUYER_PAYS_MINOR = 157_500;

/** An organisation selling one Rs 1,500 ticket to a published event, as Nepal's wallets need. */
export type RupeeSale = {
  owner: Account;
  organizationId: string;
  event: { id: string; slug: string };
  ticketId: string;
  /** The owner, calling the organisation's own API from the dashboard. */
  asOwner: (method: 'get' | 'post', path: string) => request.Test;
};

/** `trustLevel` as `createOrganization` takes it: standard unless a test is about new organisers. */
export async function rupeeSale(
  app: INestApplication<App>,
  { trustLevel = 'STANDARD' }: { trustLevel?: 'NEW' | 'STANDARD' } = {},
): Promise<RupeeSale> {
  const owner = await createAccount(app);
  const { id: organizationId } = await createOrganization(app, owner, 'NPR', { trustLevel });
  const asOwner = (method: 'get' | 'post', path: string) =>
    request(app.getHttpServer())
      [method](`/v1/organizations/${organizationId}${path}`)
      .set('Cookie', owner.cookie)
      .set('Origin', DASHBOARD_ORIGIN);

  const event = (
    await asOwner('post', '/events')
      .send(eventPayload({ refundPolicy: 'UP_TO_7_DAYS' }))
      .expect(201)
  ).body as RupeeSale['event'];
  const category = await asOwner('post', `/events/${event.id}/ticket-categories`)
    .send({ name: 'Entry', description: '' })
    .expect(201);
  const ticketType = await asOwner('post', `/events/${event.id}/ticket-types`)
    .send(
      ticketTypePayload((category.body as { id: string }).id, {
        priceMinor: TICKET_MINOR,
        currency: 'NPR',
      }),
    )
    .expect(201);
  const { version } = await app
    .get(PrismaService)
    .event.findUniqueOrThrow({ where: { id: event.id } });

  await asOwner('post', `/events/${event.id}/publish`).set('If-Match', String(version)).expect(200);

  return {
    owner,
    organizationId,
    event,
    ticketId: (ticketType.body as { id: string }).id,
    asOwner,
  };
}

/** A checkout for one ticket, with the buyer's details saved, so it is ready to pay. */
export async function rupeeCheckout(
  app: INestApplication<App>,
  { event, ticketId }: RupeeSale,
  language?: Language,
): Promise<CreatedCheckout> {
  const http = () => request(app.getHttpServer());
  const created = createdCheckoutSchema.parse(
    (
      await http()
        .post('/v1/checkouts')
        .send({
          eventSlug: event.slug,
          clientKey: randomUUID(),
          deviceKey: randomUUID(),
          lines: [{ ticketTypeId: ticketId, quantity: 1, choiceIds: [] }],
          ...(language && { language }),
        })
        .expect(201)
    ).body,
  );

  await http()
    .patch(`/v1/checkouts/${created.id}`)
    .set('x-checkout-token', created.token)
    .send(buyerPayload())
    .expect(200);

  return created;
}
