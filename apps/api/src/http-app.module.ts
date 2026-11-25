import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { ThrottlerGuard } from '@nestjs/throttler';
import { SentryModule } from '@sentry/nestjs/setup';
import { ZodSerializerInterceptor, ZodValidationPipe } from 'nestjs-zod';

import { CoreModule } from '#core/core.module.js';
import { HealthModule } from '#core/health/health.module.js';
import { OriginGuard } from '#core/http/origin.guard.js';
import { ProblemDetailsFilter } from '#core/http/problem-details.filter.js';
import { LiveStreamModule } from '#core/live/live.module.js';
import { RateLimitModule } from '#core/rate-limit/rate-limit.module.js';

import { AbroadModule } from './modules/abroad/index.js';
import { AuditModule } from './modules/audit/index.js';
import { BookingsModule } from './modules/bookings/index.js';
import { BoxOfficeModule } from './modules/box-office/index.js';
import { BuyersModule } from './modules/buyers/index.js';
import { CatalogModule } from './modules/catalog/index.js';
import { CheckinModule } from './modules/checkin/index.js';
import { CheckoutModule } from './modules/checkout/index.js';
import { ComplaintsModule } from './modules/complaints/index.js';
import { ContactsModule } from './modules/contacts/index.js';
import { DiscoveryModule } from './modules/discovery/index.js';
import { EventsModule } from './modules/events/index.js';
import { GiftsModule } from './modules/gifts/index.js';
import { GuestsModule } from './modules/guests/index.js';
import { HostsModule } from './modules/hosts/index.js';
import { IdentityModule } from './modules/identity/index.js';
import { InventoryModule } from './modules/inventory/index.js';
import { InvoicesModule } from './modules/invoices/index.js';
import { IssuesModule } from './modules/issues/index.js';
import { NotificationsModule } from './modules/notifications/index.js';
import { OccasionsModule } from './modules/occasions/index.js';
import { OrganizationsModule } from './modules/organizations/index.js';
import { PaymentsModule } from './modules/payments/index.js';
import { PayoutsModule } from './modules/payouts/index.js';
import { PlacesModule } from './modules/places/index.js';
import { PlatformAdminModule } from './modules/platform-admin/index.js';
import { PlatformSettingsHttpModule } from './modules/platform-settings/index.js';
import { PrivacyModule } from './modules/privacy/index.js';
import { PromotionsModule } from './modules/promotions/index.js';
import { RefundsModule } from './modules/refunds/index.js';
import { TicketingModule } from './modules/ticketing/index.js';
import { VendorsModule } from './modules/vendors/index.js';
import { VenuesModule } from './modules/venues/index.js';

@Module({
  imports: [
    // First, so a report carries the request it came from. It does nothing without a DSN.
    SentryModule.forRoot(),
    CoreModule,
    RateLimitModule,
    HealthModule,
    LiveStreamModule,
    IdentityModule,
    NotificationsModule,
    OrganizationsModule,
    PaymentsModule,
    InvoicesModule,
    PayoutsModule,
    EventsModule,
    InventoryModule,
    PromotionsModule,
    CatalogModule,
    DiscoveryModule,
    ComplaintsModule,
    VendorsModule,
    PlacesModule,
    OccasionsModule,
    CheckoutModule,
    PrivacyModule,
    TicketingModule,
    BoxOfficeModule,
    CheckinModule,
    GuestsModule,
    IssuesModule,
    RefundsModule,
    VenuesModule,
    BookingsModule,
    HostsModule,
    BuyersModule,
    ContactsModule,
    GiftsModule,
    AbroadModule,
    AuditModule,
    PlatformAdminModule,
    PlatformSettingsHttpModule,
  ],
  providers: [
    // Who a request is counted as is set by `RateLimitModule`'s `getTracker`, not by subclassing.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: OriginGuard },
    { provide: APP_PIPE, useClass: ZodValidationPipe },
    { provide: APP_INTERCEPTOR, useClass: ZodSerializerInterceptor },
    { provide: APP_FILTER, useClass: ProblemDetailsFilter },
  ],
})
export class HttpAppModule {}
