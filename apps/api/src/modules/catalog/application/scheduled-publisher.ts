import { Injectable, Logger } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

import { AuditLog, SYSTEM_ACTOR } from '#core/audit/audit-log.js';
import { reportProblem } from '#core/errors/report-problem.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { EventsService } from '../../events/index.js';
import { LimitReachedError } from '../../platform-settings/index.js';

import { EventLifecycleService } from './event-lifecycle.service.js';

const BATCH_SIZE = 50;

/**
 * The version from the list goes into each write, so a change made since then wins, and the event
 * is looked at again on the next run. That also makes a second worker harmless.
 */
@Injectable()
export class ScheduledPublisher {
  private readonly logger = new Logger(ScheduledPublisher.name);

  constructor(
    private readonly cls: ClsService,
    private readonly tenant: TenantContext,
    private readonly audit: AuditLog,
    private readonly events: EventsService,
    private readonly lifecycle: EventLifecycleService,
    private readonly clock: Clock,
  ) {}

  async publishDue(): Promise<void> {
    const now = this.clock.now();
    const due = await this.events.listDuePublishes(now, BATCH_SIZE);

    for (const { id, organizationId, version } of due) {
      try {
        await this.cls.run(async () => {
          this.tenant.enter(organizationId);
          this.audit.enter(SYSTEM_ACTOR);
          await this.publish(id, version, now);
        });
      } catch (error) {
        // One event's problem mustn't stop every other organiser's on-sale.
        reportProblem(this.logger, { err: error, eventId: id }, 'Scheduled publish failed');
      }
    }
  }

  private async publish(id: string, version: number, now: Date): Promise<void> {
    const { isReady, checks, actions } = await this.lifecycle.readiness(id);

    if (isReady && actions.includes('PUBLISH')) {
      try {
        await this.events.transition(id, String(version), 'PUBLISH');
        return;
      } catch (error) {
        // At the organiser's limit of live events (decision 496), which waiting won't change. Left
        // due, it was tried every minute until the event ended, and fifty of them would fill every
        // batch and stop everyone else's on-sale. So it fails as an unready one does, and the team
        // is told.
        if (!(error instanceof LimitReachedError)) {
          throw error;
        }
      }
    }

    const missing = checks.filter(({ isRequired, isDone }) => isRequired && !isDone);

    await this.events.markPublishFailed(
      id,
      version,
      now,
      missing.map(({ check }) => check),
    );
  }
}
