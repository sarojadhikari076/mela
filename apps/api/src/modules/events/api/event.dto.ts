import { eventSchema } from '@ticketpulse/contracts';
import { createZodDto } from 'nestjs-zod';

/**
 * One event as the API answers with it. Three controllers in two modules return exactly this, and
 * each used to wrap the schema itself, so the generated OpenAPI carried three identical schemas
 * under three names. `events` owns it, and `catalog` takes it through this module's index.
 */
export class EventDto extends createZodDto(eventSchema) {}
