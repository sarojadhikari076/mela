import { Body, Controller, HttpCode, Param, Post, Put } from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  EVENT_EDITOR_ROLES,
  eventArtworkInputSchema,
  eventSchema,
  imageSchema,
  imageUploadInputSchema,
  imageUploadSchema,
  problemSchema,
} from '@ticketpulse/contracts';
import type { EventView, ImageUpload, ImageView } from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireRole } from '../../../core/authorization/policy.js';
import { EventsService } from '../application/events.service.js';

class ImageUploadInputDto extends createZodDto(imageUploadInputSchema) {}
class ImageUploadDto extends createZodDto(imageUploadSchema) {}
class ImageDto extends createZodDto(imageSchema) {}
class EventArtworkInputDto extends createZodDto(eventArtworkInputSchema) {}
class EventArtworkDto extends createZodDto(eventSchema) {}
class EventImageProblemDto extends createZodDto(problemSchema) {}

@ApiTags('Events')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiUnauthorizedResponse({ type: EventImageProblemDto.Output })
@ApiForbiddenResponse({ type: EventImageProblemDto.Output })
@ApiNotFoundResponse({ type: EventImageProblemDto.Output })
@Controller('organizations/:orgId/events/:eventId')
export class EventImagesController {
  constructor(private readonly events: EventsService) {}

  @Post('images')
  @RequireRole(...EVENT_EDITOR_ROLES)
  @ZodResponse({ status: 201, type: ImageUploadDto })
  prepareUpload(
    @Param('eventId') eventId: string,
    @Body() body: ImageUploadInputDto,
  ): Promise<ImageUpload> {
    return this.events.prepareImageUpload(eventId, body);
  }

  @Post('images/:imageId/complete')
  @HttpCode(200)
  @RequireRole(...EVENT_EDITOR_ROLES)
  @ZodResponse({ type: ImageDto })
  @ApiConflictResponse({ type: EventImageProblemDto.Output })
  complete(
    @Param('eventId') eventId: string,
    @Param('imageId') imageId: string,
  ): Promise<ImageView> {
    return this.events.completeImage(eventId, imageId);
  }

  @Put('artwork')
  @RequireRole(...EVENT_EDITOR_ROLES)
  @ZodResponse({ type: EventArtworkDto })
  setArtwork(
    @Param('eventId') eventId: string,
    @Body() body: EventArtworkInputDto,
  ): Promise<EventView> {
    return this.events.setArtwork(eventId, body);
  }
}
