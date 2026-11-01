import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { ZodSerializerInterceptor, ZodValidationPipe } from 'nestjs-zod';

import { CoreModule } from './core/core.module.js';
import { HealthModule } from './core/health/health.module.js';
import { OriginGuard } from './core/http/origin.guard.js';
import { ProblemDetailsFilter } from './core/http/problem-details.filter.js';
import { AuditModule } from './modules/audit/index.js';
import { CatalogModule } from './modules/catalog/index.js';
import { CheckoutModule } from './modules/checkout/index.js';
import { EventsModule } from './modules/events/index.js';
import { IdentityModule } from './modules/identity/index.js';
import { InventoryModule } from './modules/inventory/index.js';
import { OrganizationsModule } from './modules/organizations/index.js';
import { PaymentsModule } from './modules/payments/index.js';
import { PromotionsModule } from './modules/promotions/index.js';
import { TicketingModule } from './modules/ticketing/index.js';

@Module({
  imports: [
    CoreModule,
    HealthModule,
    IdentityModule,
    OrganizationsModule,
    PaymentsModule,
    EventsModule,
    InventoryModule,
    PromotionsModule,
    CatalogModule,
    CheckoutModule,
    TicketingModule,
    AuditModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: OriginGuard },
    { provide: APP_PIPE, useClass: ZodValidationPipe },
    { provide: APP_INTERCEPTOR, useClass: ZodSerializerInterceptor },
    { provide: APP_FILTER, useClass: ProblemDetailsFilter },
  ],
})
export class HttpAppModule {}
