import type { PriceCardPart } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { AuditLog } from '#core/audit/audit-log.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import {
  TenantPrismaService,
  type TenantTransaction,
} from '#core/tenancy/tenant-prisma.service.js';

import { VenueItemNotFoundError } from '../domain/venue-errors.js';

type Change = 'added' | 'changed' | 'removed';

/** What a change wrote, or null when there was no such row to change. */
type Write<Row> = (transaction: TenantTransaction) => Promise<Row | null>;

/**
 * Every change to a venue's halls, shifts, prices and terms goes through here: in one transaction,
 * with one `PRICE_CARD_CHANGED` entry naming what changed and how (decision 674), so who moved a
 * price is always on record. A write that finds nothing is one 404 for every kind of item.
 */
@Injectable()
export class VenueChanges {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly audit: AuditLog,
    private readonly tenant: TenantContext,
  ) {}

  run<Row extends { id: string; name: string }>(
    part: PriceCardPart,
    change: Change,
    write: Write<Row>,
  ): Promise<Row> {
    return this.prisma.client.$transaction(async (transaction) => {
      const row = await write(transaction);

      if (!row) {
        throw new VenueItemNotFoundError();
      }

      await this.audit.record(transaction, {
        organizationId: this.tenant.organizationId,
        action: 'PRICE_CARD_CHANGED',
        targetId: row.id,
        targetLabel: row.name,
        after: { part, change },
      });

      return row;
    });
  }

  /** `archive` gives back the name the item had, or null when there was nothing to remove. */
  async remove(part: PriceCardPart, id: string, archive: Write<string>): Promise<void> {
    await this.run(part, 'removed', async (transaction) => {
      const name = await archive(transaction);

      return name === null ? null : { id, name };
    });
  }
}
