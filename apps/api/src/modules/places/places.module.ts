import { Module } from '@nestjs/common';

import { PlacesController } from './api/places.controller.js';
import { PlacesRepository } from './infrastructure/places.repository.js';

/** Nepal's provinces, districts, local levels and wards, as reference data (doc 24, decision 1107). */
@Module({
  controllers: [PlacesController],
  providers: [PlacesRepository],
  exports: [PlacesRepository],
})
export class PlacesModule {}
