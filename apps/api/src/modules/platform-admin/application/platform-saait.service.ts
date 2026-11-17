import type { AddSaaitDates, SaaitDatesAdded, SaaitYear } from '@mela/contracts';
import { adDayOf, bikramSambatMonth } from '@mela/i18n';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import { DomainError } from '#core/errors/domain-error.js';

import { SaaitDatesRepository } from '../../platform-settings/index.js';
import { PlatformTargetNotFoundError } from '../domain/platform-errors.js';
import { PlatformAuditRepository } from '../infrastructure/platform-audit.repository.js';

class SaaitDayNotInMonthError extends DomainError {
  readonly code = 'SAAIT_DAY_NOT_IN_MONTH';
  readonly status = 422;
  readonly title = 'That month doesn’t have that day';
}

const monthLabel = (month: number, year: number) => `${bikramSambatMonth(month)} ${String(year)}`;

/**
 * Staff entering each Bikram Sambat year's saait dates from the published patro, and taking off
 * one it corrects (decisions 665 and 676). Every change is in the platform log, since every
 * venue's calendar and peak prices read the same list.
 */
@Injectable()
export class PlatformSaaitService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly saait: SaaitDatesRepository,
    private readonly log: PlatformAuditRepository,
  ) {}

  async year(year: number): Promise<SaaitYear> {
    const [dates, years] = await Promise.all([this.saait.year(year), this.saait.years()]);

    return { year, dates, years };
  }

  /** A month's days of one kind, as a patro prints them. One day the month lacks writes none. */
  add({ kind, year, month, days }: AddSaaitDates): Promise<SaaitDatesAdded> {
    const sorted = days.toSorted((first, second) => first - second);
    const dates = sorted.map((day) => {
      const date = adDayOf({ year, month, day });

      if (date === null) {
        throw new SaaitDayNotInMonthError(
          `${monthLabel(month, year)} has no day ${String(day)}. Check the day in the patro.`,
        );
      }

      return { kind, date, bsYear: year, bsMonth: month, bsDay: day };
    });

    return this.prisma.$transaction(async (transaction) => {
      const added = await this.saait.add(transaction, dates);

      await this.log.record(transaction, {
        action: 'SAAIT_DATES_ADDED',
        targetType: 'SYSTEM',
        targetId: `saait:${String(year)}`,
        targetLabel: monthLabel(month, year),
        details: { kind, days: sorted.join(', '), added: String(added) },
      });

      return { added };
    });
  }

  remove(id: string, reason: string): Promise<void> {
    return this.prisma.$transaction(async (transaction) => {
      const removed = await this.saait.remove(transaction, id);

      if (!removed) {
        throw new PlatformTargetNotFoundError();
      }

      await this.log.record(transaction, {
        action: 'SAAIT_DATE_REMOVED',
        targetType: 'SYSTEM',
        targetId: `saait:${String(removed.year)}`,
        targetLabel: `${String(removed.day)} ${monthLabel(removed.month, removed.year)}`,
        reason,
        details: { kind: removed.kind, date: removed.date },
      });
    });
  }
}
