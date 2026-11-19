import {
  abilityFor,
  toCurrencyCode,
  type FunctionSheet,
  type FunctionSheetDay,
} from '@mela/contracts';
import { dateInNepal } from '@mela/i18n';
import { Injectable } from '@nestjs/common';

import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { VenueReads } from '../../venues/index.js';
import { BookingNotFoundError, NoFunctionSheetError } from '../domain/booking-errors.js';
import {
  inFloorOrder,
  kitchenSheetOf,
  sheetFrom,
  type KitchenSheet,
  type SheetPlaces,
  type SheetSource,
} from '../domain/function-sheet.js';
import { FunctionSheetsRepository } from '../infrastructure/function-sheets.repository.js';
import { ReceiptNamesRepository } from '../infrastructure/receipt-names.repository.js';

import { BookingMoneyReads } from './booking-money-reads.service.js';

/**
 * The function sheet (doc 22, P1h; decision 680): one booking's, or every function on a day.
 * Everyone who works a function reads it, door staff included; the family's number follows
 * `read Booking`, which the venue's own roles have, and what they still owe follows `read Receipt`,
 * through P1f's reads.
 */
@Injectable()
export class FunctionSheets {
  constructor(
    private readonly sheets: FunctionSheetsRepository,
    private readonly venue: VenueReads,
    private readonly names: ReceiptNamesRepository,
    private readonly money: BookingMoneyReads,
    private readonly tenant: TenantContext,
    private readonly clock: Clock,
  ) {}

  async one(bookingId: string): Promise<FunctionSheet> {
    const [source, places] = await Promise.all([this.sourceOf(bookingId), this.places()]);

    return this.sheetFor(source, places);
  }

  /** The sheet as it is printed for the kitchen: built with no money, whoever prints it. */
  async kitchenCopy(bookingId: string): Promise<KitchenSheet> {
    const [source, places] = await Promise.all([this.sourceOf(bookingId), this.places()]);

    return kitchenSheetOf(source, places, { phone: this.reader().can('read', 'Booking') });
  }

  /**
   * Every function on `date`, today in Nepal when left out, or on every day to `to`: by day, then
   * in the order the floor works them. A run of days is a list to plan the week from, so it reads
   * no money, which would be one read a booking (decision 826).
   */
  async day(date = dateInNepal(this.clock.now()), to = date): Promise<FunctionSheetDay> {
    const isRun = to !== date;
    const [sources, places] = await Promise.all([
      this.sheets.between(date, to, this.clock.now()),
      this.places(),
    ]);
    const phone = this.reader().can('read', 'Booking');
    const sheets = isRun
      ? sources.map((source) => sheetFrom(source, places, { phone, balanceDue: null }))
      : await Promise.all(sources.map((source) => this.sheetFor(source, places)));

    return {
      date,
      to,
      // Stable, so each day keeps the floor's order.
      sheets: inFloorOrder(sheets, places).toSorted((a, b) => a.date.localeCompare(b.date)),
    };
  }

  private async sourceOf(bookingId: string): Promise<SheetSource> {
    const source = await this.sheets.one(bookingId, this.clock.now());

    if (source === undefined) {
      throw new BookingNotFoundError();
    }

    if (source === null) {
      throw new NoFunctionSheetError();
    }

    return source;
  }

  private reader() {
    return abilityFor(this.tenant.member.role);
  }

  private async sheetFor(source: SheetSource, places: SheetPlaces): Promise<FunctionSheet> {
    const reader = this.reader();

    return sheetFrom(source, places, {
      phone: reader.can('read', 'Booking'),
      balanceDue: reader.can('read', 'Receipt') ? await this.balanceDue(source.id) : null,
    });
  }

  /** What the family still owes on its schedule, or null before there is a schedule. */
  private async balanceDue(bookingId: string): Promise<FunctionSheet['balanceDue']> {
    const { totalMinor, dueMinor, currency } = await this.money.money(bookingId);

    return totalMinor === null
      ? null
      : { amountMinor: dueMinor, currency: toCurrencyCode(currency) };
  }

  private async places(): Promise<SheetPlaces> {
    const [halls, shifts, packages, { name }] = await Promise.all([
      this.venue.hallsInUse(),
      this.venue.shiftsInUse(),
      this.venue.packages(),
      this.names.venue(this.tenant.organizationId),
    ]);

    return { venueName: name, halls, shifts, packages };
  }
}
