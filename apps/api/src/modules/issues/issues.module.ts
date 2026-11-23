import { Module } from '@nestjs/common';

import { EventsModule } from '../events/index.js';
import { OrdersModule } from '../orders/index.js';
import { OrganizationsModule } from '../organizations/index.js';
import { PlatformSettingsModule } from '../platform-settings/index.js';

import { IssuesController } from './api/issues.controller.js';
import { ReporterIssuesController } from './api/reporter-issues.controller.js';
import { AccountReports } from './application/account-reports.js';
import { IssuesService } from './application/issues.service.js';
import { ReporterIssuesService } from './application/reporter-issues.service.js';
import { IssuesRepository } from './infrastructure/issues.repository.js';

/**
 * Attendee reports: lost and found, safety and other problems at an event. Sits above `events`,
 * `orders` and `organizations`, and only reads them. Doc 14, decision 264.
 */
@Module({
  imports: [EventsModule, OrdersModule, OrganizationsModule, PlatformSettingsModule],
  controllers: [IssuesController, ReporterIssuesController],
  providers: [AccountReports, IssuesRepository, IssuesService, ReporterIssuesService],
  // The bell shows how many reports wait, beside catalog's alerts (decision 286); a buyer account
  // reports and follows its own through `buyers` (decision 1049).
  exports: [AccountReports, IssuesService, ReporterIssuesService],
})
export class IssuesModule {}
