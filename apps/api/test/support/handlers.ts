import type { INestApplicationContext } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

import { EnvService } from '#core/config/env.service.js';
import type { EmailSender } from '#core/email/email-sender.js';
import type { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { EventsService } from '../../src/modules/events/index.js';
import { OrdersRepository, OrderTimeline } from '../../src/modules/orders/index.js';
import { OrderEmailService } from '../../src/modules/ticketing/application/order-email.service.js';
import { OrderPaidHandler } from '../../src/modules/ticketing/application/order-paid.handler.js';
import { TicketPdfService } from '../../src/modules/ticketing/application/ticket-pdf.service.js';
import { TicketIssuer, TicketsRepository } from '../../src/modules/ticketing/index.js';

/**
 * Doc 18's Phase 5, item 2.
 *
 * **Why a handler is built by hand at all.** The email handlers live in the worker's modules, and
 * an integration test boots `HttpAppModule`, so `app.get(OrderPaidHandler)` has nothing to find.
 * Booting the worker instead would start its queue consumers alongside 52 other test files, which
 * is the interference `support/database.ts` describes. So a test takes the real dependencies out
 * of the HTTP injector and assembles the handler itself, and `worker-app.test.ts` is what proves
 * the worker's own module wires the same thing — a provider missing there would otherwise only
 * show when the real worker failed to start.
 */
export const NO_REGISTRY = { on: () => undefined } as unknown as DomainEventRegistry;

/**
 * The order-paid handler, with the sender you give it. Shared because it reaches ten providers
 * through `OrderEmailService`, and two files were carrying the same seventeen lines: a dependency
 * added to that service used to break both, identically, and now breaks one place.
 */
export function orderPaidHandler(
  app: INestApplicationContext,
  sender: EmailSender,
): OrderPaidHandler {
  // `{ strict: false }` throughout, because each of these lives in a module of its own.
  return new OrderPaidHandler(
    NO_REGISTRY,
    app.get(OrdersRepository, { strict: false }),
    app.get(TicketIssuer, { strict: false }),
    new OrderEmailService(
      app.get(OrderTimeline, { strict: false }),
      app.get(TicketsRepository, { strict: false }),
      app.get(TicketIssuer, { strict: false }),
      app.get(EventsService, { strict: false }),
      sender,
      app.get(TicketPdfService, { strict: false }),
      app.get(TenantContext, { strict: false }),
      app.get(ClsService, { strict: false }),
      app.get(EnvService, { strict: false }),
      app.get(Clock, { strict: false }),
    ),
  );
}
