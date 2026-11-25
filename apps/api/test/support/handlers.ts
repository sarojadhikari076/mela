import type { INestApplicationContext } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';
import type { EmailSender } from '#core/email/email-sender.js';
import { OccasionContext } from '#core/occasion-scope/occasion-context.js';
import type { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';
import { SmsSender } from '#core/sms/sms-sender.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { FamilyBookings } from '../../src/modules/bookings/index.js';
import {
  AccountContactCodeHandler,
  AccountDeletionCodeHandler,
} from '../../src/modules/buyers/index.js';
import { EventsService } from '../../src/modules/events/index.js';
import {
  FamilyCodeHandler,
  FamilyReach,
  FunctionFollower,
  FunctionPasses,
  GuestFunctions,
} from '../../src/modules/hosts/index.js';
import { SignInCodeHandler } from '../../src/modules/identity/index.js';
import {
  CodeAllowance,
  MessagesRepository,
  PaidMessages,
} from '../../src/modules/messaging/index.js';
import { OccasionCodeHandler, OccasionReach } from '../../src/modules/occasions/index.js';
import { OrdersRepository, OrderTimeline } from '../../src/modules/orders/index.js';
import { FeatureGate, OrganizationLimits } from '../../src/modules/platform-settings/index.js';
import { BuyerDataCodeHandler } from '../../src/modules/privacy/application/buyer-data-code.handler.js';
import { BuyerDataRepository } from '../../src/modules/privacy/infrastructure/buyer-data.repository.js';
import { LookupCodeIssuer } from '../../src/modules/ticketing/application/lookup-code-issuer.service.js';
import { OrderEmailService } from '../../src/modules/ticketing/application/order-email.service.js';
import { OrderPaidHandler } from '../../src/modules/ticketing/application/order-paid.handler.js';
import { OrderTexts } from '../../src/modules/ticketing/application/order-text.service.js';
import { TicketLookupCodeHandler } from '../../src/modules/ticketing/application/ticket-lookup-code.handler.js';
import { TicketPdfService } from '../../src/modules/ticketing/application/ticket-pdf.service.js';
import {
  TicketIssuer,
  TicketKeys,
  TicketLookupsRepository,
  TicketsRepository,
} from '../../src/modules/ticketing/index.js';

/**
 * Doc 18's Phase 5, item 2, and doc 14, decision 333.
 *
 * **Why a handler is built by hand at all.** The email handlers live in the worker's modules, and
 * an integration test boots `HttpAppModule`, so `app.get(OrderPaidHandler)` has nothing to find.
 * Booting the worker instead would start its queue consumers alongside every other test file, which
 * is the interference `support/database.ts` describes. So a test takes the real dependencies out
 * of the HTTP injector and assembles the handler itself, and `worker-app.test.ts` is what proves
 * the worker's own module wires the same thing — a provider missing there would otherwise only
 * show when the real worker fails to start.
 */
export const NO_REGISTRY = { on: () => undefined } as unknown as DomainEventRegistry;

/** The code issuer every code handler shares, with the senders you give it. */
function lookupIssuer(
  app: INestApplicationContext,
  emails: EmailSender,
  sms: SmsSender,
): LookupCodeIssuer {
  return new LookupCodeIssuer(
    app.get(TicketLookupsRepository, { strict: false }),
    emails,
    sms,
    app.get(CodeAllowance, { strict: false }),
    app.get(EnvService, { strict: false }),
    app.get(Clock, { strict: false }),
  );
}

/**
 * The order-paid handler, with the sender you give it. Shared because it reaches ten providers
 * through `OrderEmailService`, so a dependency added to that service breaks one place rather than
 * every file that builds the handler.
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
      app.get(TicketKeys, { strict: false }),
      app.get(Clock, { strict: false }),
    ),
    new OrderTexts(
      app.get(PaidMessages, { strict: false }),
      app.get(MessagesRepository, { strict: false }),
      app.get(OrderTimeline, { strict: false }),
      app.get(TicketsRepository, { strict: false }),
      app.get(EventsService, { strict: false }),
      app.get(TenantContext, { strict: false }),
      app.get(ClsService, { strict: false }),
      app.get(EnvService, { strict: false }),
    ),
  );
}

/**
 * The handlers that send Find my tickets' and My data's codes, on one issuer with the senders you
 * give them (decision 455). SMS defaults to whatever the app was built with.
 */
export function lookupCodeHandlers(
  app: INestApplicationContext,
  emails: EmailSender,
  sms: SmsSender = app.get(SmsSender, { strict: false }),
) {
  const issuer = lookupIssuer(app, emails, sms);

  return {
    tickets: new TicketLookupCodeHandler(
      NO_REGISTRY,
      issuer,
      app.get(OrdersRepository, { strict: false }),
    ),
    buyerData: new BuyerDataCodeHandler(
      NO_REGISTRY,
      issuer,
      app.get(BuyerDataRepository, { strict: false }),
    ),
  };
}

/** Which bookings a number reaches, from their functions' members (decision 1118). */
const occasionReach = (app: INestApplicationContext) =>
  new OccasionReach(app.get(PrismaService, { strict: false }), app.get(Clock, { strict: false }));

const familyReach = (app: INestApplicationContext) =>
  new FamilyReach(
    app.get(FamilyBookings, { strict: false }),
    occasionReach(app),
    app.get(FeatureGate, { strict: false }),
    app.get(OrganizationLimits, { strict: false }),
  );

/**
 * The handler that texts a palace family's code (decision 922), on the issuer Find my tickets uses,
 * with the senders you give it. A family's code is never emailed, but the issuer is one class.
 */
export function familyCodeHandler(
  app: INestApplicationContext,
  emails: EmailSender,
  sms: SmsSender,
) {
  const issuer = lookupIssuer(app, emails, sms);

  return new FamilyCodeHandler(NO_REGISTRY, issuer, familyReach(app));
}

/**
 * The handler that texts the code a family starts its first function with (decision 1107), on the
 * same issuer, so it passes every limit a family's own code does.
 */
export function occasionCodeHandler(
  app: INestApplicationContext,
  emails: EmailSender,
  sms: SmsSender,
) {
  return new OccasionCodeHandler(NO_REGISTRY, lookupIssuer(app, emails, sms), occasionReach(app));
}

/**
 * The worker's reaction to a booking's change (decision 934), on the HTTP app's own services: the
 * function's event and passes made to match the booking as it now stands.
 */
export function functionFollower(app: INestApplicationContext) {
  return new FunctionFollower(
    NO_REGISTRY,
    app.get(FamilyBookings, { strict: false }),
    app.get(GuestFunctions, { strict: false }),
    app.get(FunctionPasses, { strict: false }),
    app.get(TenantContext, { strict: false }),
    app.get(OccasionContext, { strict: false }),
    app.get(ClsService, { strict: false }),
  );
}

/**
 * The handler that sends a buyer account's code for a contact (decision 1033), on the issuer Find my
 * tickets uses, with the senders you give it.
 */
export function accountContactHandler(
  app: INestApplicationContext,
  emails: EmailSender,
  sms: SmsSender = app.get(SmsSender, { strict: false }),
) {
  const issuer = lookupIssuer(app, emails, sms);

  return new AccountContactCodeHandler(
    NO_REGISTRY,
    issuer,
    app.get(OrdersRepository, { strict: false }),
    familyReach(app),
    occasionReach(app),
  );
}

/** Sends a buyer's sign-in codes as the worker does, with the senders you give it (1034). */
export function signInCodeHandler(
  app: INestApplicationContext,
  emails: EmailSender,
  sms: SmsSender = app.get(SmsSender, { strict: false }),
) {
  return new SignInCodeHandler(
    NO_REGISTRY,
    emails,
    sms,
    app.get(CodeAllowance, { strict: false }),
    app.get(EnvService, { strict: false }),
  );
}

/** Sends the code that closes a buyer account as the worker does (decision 1048). */
export function accountDeletionHandler(
  app: INestApplicationContext,
  emails: EmailSender,
  sms: SmsSender = app.get(SmsSender, { strict: false }),
): AccountDeletionCodeHandler {
  return new AccountDeletionCodeHandler(NO_REGISTRY, lookupIssuer(app, emails, sms));
}
