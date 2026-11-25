import { Injectable } from '@nestjs/common';

import { PrismaService } from '../database/prisma.service.js';
import { alongside, scopeArgs, type Where } from '../scoping/scope-args.js';

import { EVENT_SCOPED_FIELDS, EventNotAssignedError } from './event-scope.js';
import { TenantContext } from './tenant-context.js';
import { TENANT_MODELS } from './tenant-models.js';

type Scope = {
  field: string | undefined;
  eventIds: readonly string[] | null;
};

/** Added beside any `AND` already there, so a caller's own conditions all still apply. */
function eventFilter({ field, eventIds }: Scope, where: Where) {
  if (!field || !eventIds) {
    return {};
  }

  return alongside(where, { [field]: { in: [...eventIds] } });
}

function checkRow({ field, eventIds }: Scope, row: object): void {
  const eventId = field ? (row as Record<string, unknown>)[field] : undefined;

  if (field && eventIds && (typeof eventId !== 'string' || !eventIds.includes(eventId))) {
    throw new EventNotAssignedError();
  }
}

function createTenantClient(prisma: PrismaService, tenant: TenantContext) {
  return prisma.$extends({
    query: {
      $allModels: {
        $allOperations({ model, operation, args, query }) {
          if (!TENANT_MODELS.has(model)) {
            throw new Error(`${model} is not tenant-owned, so it can't use the tenant client`);
          }

          const events = { field: EVENT_SCOPED_FIELDS[model], eventIds: tenant.eventScope };

          return query(
            scopeArgs(operation, args, {
              client: 'tenant client',
              field: 'organizationId',
              value: tenant.organizationId,
              narrow: (where) => eventFilter(events, where),
              checkRow: (row) => {
                checkRow(events, row);
              },
            }),
          );
        },
      },
    },
  });
}

type TenantClient = ReturnType<typeof createTenantClient>;

/**
 * Hand this across modules when their writes must succeed together, as doc 05's exception allows.
 * Each module's repository still only touches its own tables.
 */
export type TenantTransaction = Parameters<Parameters<TenantClient['$transaction']>[0]>[0];

/** The only way a repository reaches tenant-owned tables. See docs/06-domain-model.md. */
@Injectable()
export class TenantPrismaService {
  readonly client: TenantClient;

  constructor(prisma: PrismaService, tenant: TenantContext) {
    this.client = createTenantClient(prisma, tenant);
  }
}
