import { addDays, dateInNepal, hourInNepal } from '@mela/i18n';
import { Injectable, Logger } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

import { PrismaService } from '#core/database/prisma.service.js';
import { reportProblem } from '#core/errors/report-problem.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { writeStaffPush } from '../../organizations/index.js';
import { instalmentDues } from '../domain/instalment-dues.js';
import { InstalmentsRepository } from '../infrastructure/instalments.repository.js';
import { MorningCountsRepository } from '../infrastructure/morning-counts.repository.js';
import { PaymentsRepository } from '../infrastructure/payments.repository.js';

/** A morning push that runs this late, the worker having been down at 07:00, says nothing. */
const LATEST_HOUR = 11;

/**
 * The morning's pushes to each venue's team (decision 1001), from a job at 07:00 in Nepal: how many
 * functions it has today, and how many families owe an instalment tomorrow, so the cashier can
 * call ahead. Only confirmed money counts as paid, as everywhere. Each venue is counted alone, so
 * one that fails leaves the rest their pushes.
 */
@Injectable()
export class MorningPushes {
  private readonly logger = new Logger(MorningPushes.name);

  constructor(
    private readonly counts: MorningCountsRepository,
    private readonly instalments: InstalmentsRepository,
    private readonly payments: PaymentsRepository,
    private readonly root: PrismaService,
    private readonly tenant: TenantContext,
    private readonly cls: ClsService,
    private readonly clock: Clock,
  ) {}

  async send(): Promise<void> {
    const now = this.clock.now();

    if (hourInNepal(now) >= LATEST_HOUR) {
      return;
    }

    const today = dateInNepal(now);
    const tomorrow = addDays(today, 1);
    const [functions, venuesDue] = await Promise.all([
      this.counts.functionsOn(today),
      this.counts.venuesDueOn(tomorrow),
    ]);

    for (const [organizationId, count] of functions) {
      await writeStaffPush(this.root, { kind: 'MORNING_FUNCTIONS', organizationId, count });
    }

    for (const organizationId of venuesDue) {
      try {
        const count = await this.cls.run(async () => {
          this.tenant.enter(organizationId);

          return this.familiesOwing(tomorrow, today);
        });

        if (count > 0) {
          await writeStaffPush(this.root, { kind: 'PAYMENT_DUE', organizationId, count });
        }
      } catch (error) {
        reportProblem(this.logger, { err: error, organizationId }, 'A morning push failed');
      }
    }
  }

  /** The bookings in this venue with something still owed on an instalment due on `day`. */
  private async familiesOwing(day: string, today: string): Promise<number> {
    const owing = await this.instalments.owingBy(day);
    const paid = await this.payments.confirmedOn(owing.map(({ bookingId }) => bookingId));

    return owing.filter(({ bookingId, instalments }) =>
      instalmentDues(
        instalments,
        paid.filter((payment) => payment.bookingId === bookingId),
        today,
      ).instalments.some(({ dueOn, dueMinor }) => dueOn === day && dueMinor > 0),
    ).length;
  }
}
