import { randomInt } from 'node:crypto';

import {
  bookingSchema,
  menuPackageSchema,
  venueAddOnSchema,
  type BookingView,
  type QuoteInput,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import request from 'supertest';
import type { App } from 'supertest/types.js';

import { AuditLog, SYSTEM_ACTOR } from '#core/audit/audit-log.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';

import type { BookingDesk, Venue } from './venue-bookings.js';

export const RUPEES = 100;
export const VAT_BP = 1_300;

type QuoteDeskArgs = { app: () => INestApplication<App>; venue: () => Venue; desk: BookingDesk };

/**
 * What the quote tests do (doc 22, P1e), shared by `booking-quotes.test.ts` (pricing, slots,
 * tenancy) and `booking-quote-acceptance.test.ts` (the family's code, and confirming): a VAT-
 * registered venue with a package and two add-ons, a held booking, its quote and the family's link.
 */
export class QuoteDesk {
  card = { standard: '', stage: '', mocktail: '' };

  constructor(private readonly args: QuoteDeskArgs) {}

  /** A Nepali mobile of its own for each test, so a number's hourly code limit never carries over. */
  newMobile = () => `984${String(randomInt(1_000_000, 9_999_999))}`;

  /** Registers the venue for VAT and puts a package and two add-ons on its card. */
  setUpCard = async () => {
    const { app, venue, desk } = this.args;
    const make = async (part: string, body: object) =>
      (await desk.send('post', desk.path(venue().id, part), body).expect(201)).body as unknown;

    await app()
      .get(PrismaService)
      .organization.update({
        where: { id: venue().id },
        data: { vatNumber: '601234567', vatRateBp: VAT_BP },
      });
    this.card = {
      standard: menuPackageSchema.parse(
        await make('/packages', {
          name: 'Standard',
          pricePerPlateMinor: 2_000 * RUPEES,
          minimumPlates: 250,
          includesHall: true,
          menu: ['Chicken choila', 'Sel roti'],
        }),
      ).id,
      stage: venueAddOnSchema.parse(
        await make('/add-ons', { name: 'Stage', priceMinor: 35_000 * RUPEES, per: 'BOOKING' }),
      ).id,
      mocktail: venueAddOnSchema.parse(
        await make('/add-ons', { name: 'Mocktail', priceMinor: 150 * RUPEES, per: 'PLATE' }),
      ).id,
    };
  };

  quoteBody = (change: Partial<QuoteInput> = {}): QuoteInput => ({
    packageId: this.card.standard,
    plates: 300,
    addOns: [
      { id: this.card.stage, quantity: 1 },
      { id: this.card.mocktail, quantity: 1 },
    ],
    discountMinor: 0,
    ...change,
  });

  quoteOf = async (bookingId: string, change: Partial<QuoteInput> = {}) => {
    const { desk, venue } = this.args;
    const url = desk.path(venue().id, `/bookings/${bookingId}/quote`);

    return bookingSchema.parse(
      (await desk.send('post', url, this.quoteBody(change)).expect(200)).body,
    );
  };

  /** The family's page, by the link the dashboard shows: its id, and the token in its fragment. */
  family = (booking: BookingView) => {
    const link = new URL(booking.quote?.link ?? '');
    const id = link.pathname.split('/').at(-1) ?? '';
    const token = link.hash.slice(1);
    const call = (method: 'get' | 'post', rest = '', body?: object) =>
      request(this.args.app().getHttpServer())
        [method](`/v1/booking-quotes/${id}${rest}`)
        .set('x-quote-token', token)
        .send(body);

    return { id, token, call };
  };

  heldBooking = (phone = this.newMobile()): Promise<BookingView> => {
    const { desk, venue } = this.args;

    return desk.logEnquiry(venue().id, {
      phone,
      slot: { hallId: venue().hallA, shiftId: venue().evening, date: desk.freshDate() },
      then: 'HOLD',
    });
  };

  /** Runs as the venue, as P1f's payment recording will. */
  asVenue = <Result>(work: () => Promise<Result>): Promise<Result> => {
    const app = this.args.app();

    return app.get(ClsService).run(() => {
      app.get(TenantContext).enter(this.args.venue().id);
      app.get(AuditLog).enter(SYSTEM_ACTOR);

      return work();
    });
  };
}
