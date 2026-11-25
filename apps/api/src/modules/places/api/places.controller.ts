import { placesSchema, type Places } from '@mela/contracts';
import { Controller, Get, Header } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Public } from '#core/authorization/policy.js';

import { PlacesRepository } from '../infrastructure/places.repository.js';

class PlacesDto extends createZodDto(placesSchema) {}

/** The whole list for a picker, cached a day: it changes only when Nepal's map does. */
@ApiTags('Places')
@Controller('places')
export class PlacesController {
  constructor(private readonly places: PlacesRepository) {}

  @Get()
  @Public()
  @Header('Cache-Control', 'public, max-age=86400')
  @ZodResponse({ type: PlacesDto })
  all(): Promise<Places> {
    return this.places.all();
  }
}
