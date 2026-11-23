import { Injectable } from '@nestjs/common';

import { PrismaService } from '../database/prisma.service.js';

import { EVENT_SCOPED_FIELDS, EventNotAssignedError } from './event-scope.js';
import { TenantContext } from './tenant-context.js';

/** Add a model here when it gains `organization_id`. Anything else is refused. */
const TENANT_MODELS = new Set([
  'Allocation',
  'Booking',
  'BookingAppointment',
  'BookingDelegate',
  'Household',
  'FunctionEvent',
  'Gift',
  'AbroadPage',
  'Blessing',
  'BookingQuote',
  'BookingInstalment',
  'BookingPayment',
  'Receipt',
  'BookingTerms',
  'HallBlock',
  'WaitlistEntry',
  'Hall',
  'HallPart',
  'HallRent',
  'MenuPackage',
  'PeakPrice',
  'Shift',
  'VenueAddOn',
  'EventArtist',
  'EventStaff',
  'Gate',
  'GuestImport',
  'IssuedTicket',
  'Issue',
  'IssueMessage',
  'LedgerEntry',
  'Order',
  'OrderAnswer',
  'OrderItem',
  'OrderEvent',
  'AuditLog',
  'Event',
  'Occurrence',
  'InventoryPool',
  'Media',
  'Message',
  'OptionChoice',
  'OptionGroup',
  'PromoCode',
  'PromoCodeTicket',
  'Scan',
  'TicketAddOn',
  'TicketCategory',
  'TicketType',
  'TicketTypeOptionGroup',
  'TicketTypePool',
]);

const FILTERED_OPERATIONS = new Set([
  'findUnique',
  'findUniqueOrThrow',
  'findFirst',
  'findFirstOrThrow',
  'findMany',
  'count',
  'aggregate',
  'groupBy',
  'update',
  'updateMany',
  'delete',
  'deleteMany',
]);

type Scope = {
  organizationId: string;
  field: string | undefined;
  eventIds: readonly string[] | null;
};

/** Added beside any `AND` already there, so a caller's own conditions all still apply. */
function eventFilter({ field, eventIds }: Scope, where: { AND?: unknown } | undefined) {
  if (!field || !eventIds) {
    return {};
  }

  return { AND: [where?.AND ?? []].flat().concat({ [field]: { in: [...eventIds] } }) };
}

function checkRow({ field, eventIds }: Scope, row: object): void {
  const eventId = field ? (row as Record<string, unknown>)[field] : undefined;

  if (field && eventIds && (typeof eventId !== 'string' || !eventIds.includes(eventId))) {
    throw new EventNotAssignedError();
  }
}

function scope(operation: string, args: object, tenant: Scope): object {
  const { organizationId } = tenant;

  if (FILTERED_OPERATIONS.has(operation)) {
    const { where } = args as { where?: { AND?: unknown } };

    return { ...args, where: { ...where, organizationId, ...eventFilter(tenant, where) } };
  }

  if (operation === 'create') {
    const { data } = args as { data: object };

    checkRow(tenant, data);

    return { ...args, data: { ...data, organizationId } };
  }

  if (operation === 'createManyAndReturn') {
    const { data } = args as { data: object | object[] };
    const rows = [data].flat();

    rows.forEach((row) => {
      checkRow(tenant, row);
    });

    return { ...args, data: rows.map((row) => ({ ...row, organizationId })) };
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

          return query(
            scope(operation, args, {
              organizationId: tenant.organizationId,
              field: EVENT_SCOPED_FIELDS[model],
              eventIds: tenant.eventScope,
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
