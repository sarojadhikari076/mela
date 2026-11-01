import { Module } from '@nestjs/common';

import { CatalogModule } from '../catalog/index.js';
import { EventsModule } from '../events/index.js';
import { InventoryModule } from '../inventory/index.js';
import { OrganizationsModule } from '../organizations/index.js';
import { CheckoutsController } from './api/checkouts.controller.js';
import { CheckoutsService } from './application/checkouts.service.js';
import { CheckoutsRepository } from './infrastructure/checkouts.repository.js';

@Module({
  imports: [CatalogModule, EventsModule, InventoryModule, OrganizationsModule],
  controllers: [CheckoutsController],
  providers: [CheckoutsRepository, CheckoutsService],
})
export class CheckoutModule {}
