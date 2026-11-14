import { createHash } from 'node:crypto';

import { minorToDecimal, type RefundRun, toCurrencyCode } from '@mela/contracts';
import { inCurrency } from '@mela/pricing';
import { Injectable, Logger } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

import { AuditLog, SYSTEM_ACTOR } from '#core/audit/audit-log.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { reportProblem } from '#core/errors/report-problem.js';
import { toCsv } from '#core/http/csv.js';
import { LivePublisher } from '#core/live/live.publisher.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { EventsService } from '../../events/index.js';
import { EventNotCancelledError, RefundRunNotRetryableError } from '../domain/refund-errors.js';
import { RefundRunsRepository } from '../infrastructure/refund-runs.repository.js';

import { RefundsService } from './refunds.service.js';

const BATCH_SIZE = 20;
/** Under the sweep's interval, so one huge event can't hold up the next. */
const TIME_BUDGET_MS = 25_000;
const LIVE_ORDERS = new Set(['PAID', 'PARTIALLY_REFUNDED']);

/** The same order in the same attempt gets the same key, so a crash can't refund it twice. */
function keyFor(runId: string, attempt: number, orderId: string): string {
  const hex = createHash('sha256')
    .update(`${runId}:${String(attempt)}:${orderId}`)
    .digest('hex');

  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32),
  ].join('-');
}

type Run = NonNullable<Awaited<ReturnType<RefundRunsRepository['find']>>>;

type RefundOneArgs = { id: string; totalMinor: number };

/**
 * Doc 07's bulk refund. A person starts it, because cancelling an event doesn't need the role that
 * moves money. Each order goes through the same refund as one from the drawer, so nothing about
 * money, tickets or emails works differently here.
 */
@Injectable()
export class RefundRunsService {
  private readonly logger = new Logger(RefundRunsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly runs: RefundRunsRepository,
    private readonly refunds: RefundsService,
    private readonly events: EventsService,
    private readonly audit: AuditLog,
    private readonly tenant: TenantContext,
    private readonly cls: ClsService,
    private readonly clock: Clock,
    private readonly live: LivePublisher,
  ) {}

  private async viewOf(eventId: string, run: Run | null): Promise<RefundRun> {
    const [{ currency }, remaining, manualOrders, refunds] = await Promise.all([
      this.events.find(eventId),
      this.runs.remaining(eventId),
      this.runs.manualOrders(eventId),
      run ? this.runs.refunds(run.id) : [],
    ]);
    const money = inCurrency(toCurrencyCode(currency));
    const done = refunds.filter(({ status }) => status === 'SUCCEEDED');
    const failed = refunds.filter(
      ({ status, runAttempt, order }) =>
        status === 'FAILED' && runAttempt === run?.attempt && LIVE_ORDERS.has(order.status),
    );

    return {
      status: run?.status ?? 'NOT_STARTED',
      remainingOrders: remaining.orders,
      remaining: money(remaining.amountMinor),
      refundedOrders: new Set(done.map(({ orderId }) => orderId)).size,
      refunded: money(done.reduce((total, { amountMinor }) => total + amountMinor, 0)),
      inProgressOrders: refunds.filter(({ status }) => status === 'PENDING').length,
      failures: failed.map(({ order, amountMinor, failureReason }) => ({
        orderId: order.id,
        code: order.code,
        buyerName: `${order.firstName} ${order.lastName}`,
        amount: money(amountMinor),
        reason: failureReason ?? 'The payment provider couldn’t return this money.',
      })),
      manualOrders,
    };
  }

  private async cancelledEvent(eventId: string) {
    const event = await this.events.find(eventId);

    if (event.status !== 'CANCELLED') {
      throw new EventNotCancelledError();
    }

    return event;
  }

  async view(eventId: string): Promise<RefundRun> {
    await this.events.find(eventId);

    return this.viewOf(eventId, await this.runs.find(this.tenant.organizationId, eventId));
  }

  /** Starting twice is the same as starting once, because an event has one run. */
  async start(eventId: string): Promise<RefundRun> {
    const event = await this.cancelledEvent(eventId);
    const organizationId = this.tenant.organizationId;

    await this.prisma.$transaction(async (transaction) => {
      const { count } = await transaction.refundRun.createMany({
        data: [{ organizationId, eventId, startedByName: this.audit.actorName }],
        skipDuplicates: true,
      });

      if (count > 0) {
        await this.audit.record(transaction, {
          organizationId,
          action: 'REFUND_RUN_STARTED',
          targetId: eventId,
          targetLabel: event.name,
        });
      }
    });

    this.live.publish(organizationId, { topic: 'refunds', eventId });

    return this.view(eventId);
  }

  async retry(eventId: string): Promise<RefundRun> {
    const event = await this.cancelledEvent(eventId);
    const organizationId = this.tenant.organizationId;

    await this.prisma.$transaction(async (transaction) => {
      const { count } = await transaction.refundRun.updateMany({
        where: { organizationId, eventId, status: 'FINISHED' },
        data: { status: 'RUNNING', attempt: { increment: 1 }, finishedAt: null },
      });

      if (count === 0) {
        throw new RefundRunNotRetryableError();
      }

      await this.audit.record(transaction, {
        organizationId,
        action: 'REFUND_RUN_RETRIED',
        targetId: eventId,
        targetLabel: event.name,
      });
    });

    this.live.publish(organizationId, { topic: 'refunds', eventId });

    return this.view(eventId);
  }

  async report(eventId: string): Promise<string> {
    const run = await this.runs.find(this.tenant.organizationId, eventId);

    await this.cancelledEvent(eventId);

    const [orders, refunds] = await Promise.all([
      this.runs.orders(eventId),
      run ? this.runs.refunds(run.id) : [],
    ]);

    return toCsv([
      ['Order', 'Buyer', 'Email', 'Paid', 'Refunded', 'Status', 'Problem'],
      ...orders.map(({ id, code, firstName, lastName, email, totalMinor, ...order }) => [
        code,
        `${firstName} ${lastName}`,
        email,
        minorToDecimal(totalMinor),
        minorToDecimal(order.refundedMinor),
        order.status,
        LIVE_ORDERS.has(order.status)
          ? (refunds.find(({ orderId, status }) => orderId === id && status === 'FAILED')
              ?.failureReason ?? '')
          : '',
      ]),
    ]);
  }

  private async refundOne(run: Run, order: RefundOneArgs): Promise<void> {
    if (order.totalMinor === 0) {
      await this.refunds.cancel(order.id, { returnToSale: false, overrideScanned: true });
      return;
    }

    await this.refunds.request(
      order.id,
      {
        clientKey: keyFor(run.id, run.attempt, order.id),
        reason: 'EVENT_CANCELLED',
        kind: 'FULL',
        includeFees: true,
        returnToSale: false,
        // The whole event was called off, so everyone is owed it, even anyone already through.
        overrideScanned: true,
        ticketIds: [],
        items: [],
      },
      run,
    );
  }

  private async advanceRun(run: Run, deadline: number): Promise<void> {
    const tried = new Set<string>();

    while (this.clock.now().getTime() < deadline) {
      const batch = (await this.runs.next(run, BATCH_SIZE + tried.size)).filter(
        ({ id }) => !tried.has(id),
      );

      if (batch.length === 0) {
        break;
      }

      for (const order of batch.slice(0, BATCH_SIZE)) {
        tried.add(order.id);

        try {
          await this.refundOne(run, order);
        } catch (error) {
          // One order mustn't stop the rest. It stays owed, so the next pass tries it again.
          reportProblem(
            this.logger,
            { orderId: order.id, err: error },
            'A bulk refund didn’t go through',
          );
        }
      }
    }

    if (await this.runs.isDone(run)) {
      await this.runs.finish(run.id, this.clock.now());
    }
  }

  /** From the worker, for every tenant. Each pass does what it can, and the next carries on. */
  async advance(): Promise<void> {
    const deadline = this.clock.now().getTime() + TIME_BUDGET_MS;

    for (const run of await this.runs.running()) {
      await this.cls.run(async () => {
        this.tenant.enter(run.organizationId);
        this.audit.enter(SYSTEM_ACTOR);
        await this.advanceRun(run, deadline);
      });
      // Progress shows on the event's page while the run goes on, and its end too.
      this.live.publish(run.organizationId, { topic: 'refunds', eventId: run.eventId });
    }
  }
}
