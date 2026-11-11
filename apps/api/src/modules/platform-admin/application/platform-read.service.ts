import type {
  PlatformOrganizationDetail,
  PlatformOverview,
  PlatformOverviewQuery,
  PlatformUserDetail,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { HealthService } from '#core/health/health.service.js';
import { Clock } from '#core/time/clock.js';

import { PlatformTargetNotFoundError } from '../domain/platform-errors.js';
import { PlatformAuditRepository } from '../infrastructure/platform-audit.repository.js';
import { PlatformOrganizationsRepository } from '../infrastructure/platform-organizations.repository.js';
import { PlatformOverviewRepository } from '../infrastructure/platform-overview.repository.js';
import { PlatformPeopleRepository } from '../infrastructure/platform-people.repository.js';

/** The outbox publishes every 5 seconds, so a queue this long means it has stopped. */
const OUTBOX_BACKLOG = 100;

@Injectable()
export class PlatformReadService {
  constructor(
    private readonly overviews: PlatformOverviewRepository,
    private readonly organizations: PlatformOrganizationsRepository,
    private readonly people: PlatformPeopleRepository,
    private readonly log: PlatformAuditRepository,
    private readonly health: HealthService,
    private readonly clock: Clock,
  ) {}

  async overview({ currency }: PlatformOverviewQuery = {}): Promise<PlatformOverview> {
    const [overview, counts, readiness] = await Promise.all([
      this.overviews.overview(this.clock.now(), currency),
      this.overviews.attentionCounts(),
      this.health.readiness(),
    ]);
    const attention: PlatformOverview['attention'] = [
      { kind: 'WORKER_STOPPED' as const, count: readiness.worker.status === 'stopped' ? 1 : 0 },
      { kind: 'URGENT_ISSUES' as const, count: counts.urgentIssues },
      { kind: 'REFUNDS_FAILED' as const, count: counts.failedRefunds },
      {
        kind: 'OUTBOX_BACKLOG' as const,
        count: counts.outbox >= OUTBOX_BACKLOG ? counts.outbox : 0,
      },
      { kind: 'DISCOVERY_PENDING' as const, count: counts.discovery },
      { kind: 'PAYOUTS_ACTION_NEEDED' as const, count: counts.payouts },
    ].filter(({ count }) => count > 0);

    return { ...overview, attention };
  }

  async organization(id: string): Promise<PlatformOrganizationDetail> {
    const detail = await this.organizations.findOrganization(id);

    if (!detail) {
      throw new PlatformTargetNotFoundError();
    }

    const [notes, history] = await Promise.all([
      this.log.notesFor(id),
      // The organisation's own entries, and those for its events.
      this.log.historyOf([id, ...detail.events.map(({ id: eventId }) => eventId)]),
    ]);

    return { ...detail, notes, history };
  }

  async user(id: string): Promise<PlatformUserDetail> {
    const detail = await this.people.findUser(id, this.clock.now());

    if (!detail) {
      throw new PlatformTargetNotFoundError();
    }

    return { ...detail, history: await this.log.historyOf([id]) };
  }
}
