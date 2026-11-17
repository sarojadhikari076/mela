import { randomUUID } from 'node:crypto';

import {
  bookingMoneySchema,
  type BookingMoney,
  type BookingView,
  type RecordPaymentInput,
  type ScheduleInput,
} from '@mela/contracts';

import type { Account } from './accounts.js';
import type { BookingDesk, Venue } from './venue-bookings.js';

export const rupees = (amount: number) => amount * 100;

/**
 * What the money tests do through the API (doc 22, P1f), on top of P1d's `BookingDesk`: a held
 * booking, its schedule, payments recorded and seen, and voids.
 */
export class MoneyDesk {
  constructor(
    private readonly desk: BookingDesk,
    private readonly venue: () => Venue,
  ) {}

  /** A family held on a fresh evening in Hall A, with a number to text. */
  heldBooking = async (account?: Account): Promise<BookingView> => {
    const { id, hallA, evening } = this.venue();
    const slot = { hallId: hallA, shiftId: evening, date: this.desk.freshDate() };

    return this.desk.logEnquiry(id, { slot, then: 'HOLD' }, account);
  };

  money = (bookingId: string, rest = '') =>
    this.desk.path(this.venue().id, `/bookings/${bookingId}${rest}`);

  moneyOf = async (bookingId: string, account?: Account): Promise<BookingMoney> =>
    bookingMoneySchema.parse(
      (await this.desk.read(this.money(bookingId, '/money'), account).expect(200)).body,
    );

  schedule = (bookingId: string, input: Partial<ScheduleInput> = {}, account?: Account) =>
    this.desk.send(
      'put',
      this.money(bookingId, '/schedule'),
      {
        totalMinor: rupees(1_000_000),
        between: [],
        payers: [{ name: 'Ram Bahadur Thapa', shareBp: 10_000 }],
        ...input,
      },
      account,
    );

  record = (bookingId: string, input: Partial<RecordPaymentInput> = {}, account?: Account) =>
    this.desk.send(
      'post',
      this.money(bookingId, '/payments'),
      {
        key: randomUUID(),
        amountMinor: rupees(100_000),
        method: 'CASH',
        payer: 'Ram Bahadur Thapa',
        reference: null,
        venueBillNumber: null,
        seen: false,
        ...input,
      },
      account,
    );

  /** Records a payment and returns it, as the money page lists it. */
  recorded = async (bookingId: string, input: Partial<RecordPaymentInput> = {}) => {
    const money = bookingMoneySchema.parse((await this.record(bookingId, input).expect(201)).body);
    const payment = money.payments[0];

    if (!payment) {
      throw new Error('The payment was not recorded');
    }

    return payment;
  };

  confirm = (bookingId: string, paymentId: string, account?: Account, venueBillNumber = '1042') =>
    this.desk.send(
      'post',
      this.money(bookingId, `/payments/${paymentId}/confirm`),
      { venueBillNumber },
      account,
    );

  void = (bookingId: string, paymentId: string, reason = 'Entered twice by mistake') =>
    this.desk.send('post', this.money(bookingId, `/payments/${paymentId}/void`), { reason });
}
