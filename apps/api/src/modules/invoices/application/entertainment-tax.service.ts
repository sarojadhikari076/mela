import {
  DEFAULT_TIMEZONE,
  minorToDecimal,
  toCurrencyCode,
  type EntertainmentTaxQuery,
  type EntertainmentTaxReport,
} from '@mela/contracts';
import { NEPAL_TIME_ZONE } from '@mela/i18n';
import { Injectable } from '@nestjs/common';

import { toCsv } from '#core/http/csv.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';

import { dayRange } from '../../orders/index.js';
import { entertainmentTax } from '../domain/entertainment-tax.js';
import { TaxReportRepository } from '../infrastructure/tax-report.repository.js';

import { EntertainmentTaxDefault } from './entertainment-tax-default.js';

/**
 * The entertainment tax an organiser owes a municipality on its admissions (decision 469), per
 * event, for the days asked, in the organisation's own currency and country's days.
 */
@Injectable()
export class EntertainmentTaxService {
  constructor(
    private readonly reports: TaxReportRepository,
    private readonly defaults: EntertainmentTaxDefault,
    private readonly tenant: TenantContext,
  ) {}

  async report({ from, to, rateBp }: EntertainmentTaxQuery): Promise<EntertainmentTaxReport> {
    const { organizationId } = this.tenant;
    const currency = toCurrencyCode(await this.reports.currencyOf(organizationId));
    const rate = rateBp ?? (await this.defaults.rateBp());
    const timeZone = currency === 'NPR' ? NEPAL_TIME_ZONE : DEFAULT_TIMEZONE;
    const groups = await this.reports.admissions(
      organizationId,
      currency,
      dayRange(from, to, timeZone),
    );
    const lines = entertainmentTax(groups, rate);
    const money = (amountMinor: number) => ({ amountMinor, currency });
    const sum = (pick: (line: (typeof lines)[number]) => number) =>
      lines.reduce((total, line) => total + pick(line), 0);

    return {
      currency,
      rateBp: rate,
      lines: lines.map((line) => ({
        event: { id: line.eventId, name: line.eventName, startsAt: line.startsAt.toISOString() },
        tickets: line.tickets,
        admissions: money(line.admissionsMinor),
        tax: money(line.taxMinor),
      })),
      total: {
        tickets: sum(({ tickets }) => tickets),
        admissions: money(sum(({ admissionsMinor }) => admissionsMinor)),
        tax: money(sum(({ taxMinor }) => taxMinor)),
      },
    };
  }

  /** The same, for an accountant: one line an event and a total, amounts as decimals. */
  async exportCsv(query: EntertainmentTaxQuery): Promise<string> {
    const { currency, rateBp, lines, total } = await this.report(query);
    const rate = `${String(rateBp / 100)}%`;

    return toCsv([
      ['Event', 'First show', 'Tickets', `Admissions (${currency})`, 'Rate', `Tax (${currency})`],
      ...lines.map(({ event, tickets, admissions, tax }) => [
        event.name,
        event.startsAt.slice(0, 10),
        String(tickets),
        minorToDecimal(admissions.amountMinor),
        rate,
        minorToDecimal(tax.amountMinor),
      ]),
      [
        'Total',
        '',
        String(total.tickets),
        minorToDecimal(total.admissions.amountMinor),
        rate,
        minorToDecimal(total.tax.amountMinor),
      ],
    ]);
  }
}
