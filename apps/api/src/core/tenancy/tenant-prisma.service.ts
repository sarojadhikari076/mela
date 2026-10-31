import { Injectable } from '@nestjs/common';

import { PrismaService } from '../database/prisma.service.js';
import { TenantContext } from './tenant-context.js';

/** Add a model here when it gains `organization_id`. Anything else is refused. */
const TENANT_MODELS = new Set([
  'Event',
  'Occurrence',
  'InventoryPool',
  'TicketType',
  'TicketTypePool',
]);

const FILTERED_OPERATIONS = new Set([
  'findUnique',
  'findUniqueOrThrow',
  'findFirst',
  'findFirstOrThrow',
  'findMany',
  'count',
  'update',
  'updateMany',
  'delete',
  'deleteMany',
]);

function scope(operation: string, args: object, organizationId: string): object {
  if (FILTERED_OPERATIONS.has(operation)) {
    const { where } = args as { where?: object };

    return { ...args, where: { ...where, organizationId } };
  }

  if (operation === 'create') {
    const { data } = args as { data: object };

    return { ...args, data: { ...data, organizationId } };
  }

  // Failing closed: an operation nobody has thought about shouldn't run unscoped.
  throw new Error(`${operation} is not supported on the tenant client`);
}

function createTenantClient(prisma: PrismaService, tenant: TenantContext) {
  return prisma.$extends({
    query: {
      $allModels: {
        $allOperations({ model, operation, args, query }) {
          if (!TENANT_MODELS.has(model)) {
            throw new Error(`${model} is not tenant-owned, so it can't use the tenant client`);
          }

          return query(scope(operation, args, tenant.organizationId));
        },
      },
    },
  });
}

/** The only way a repository reaches tenant-owned tables. See docs/06-domain-model.md. */
@Injectable()
export class TenantPrismaService {
  readonly client: ReturnType<typeof createTenantClient>;

  constructor(prisma: PrismaService, tenant: TenantContext) {
    this.client = createTenantClient(prisma, tenant);
  }
}
