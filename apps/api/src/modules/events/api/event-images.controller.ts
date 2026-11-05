import { Body, Controller, HttpCode, Param, Post, Put } from '@nestjs/common';
import { ApiCookieAuth, ApiParam, ApiTags } from '@nestjs/swagger';
import {
  EVENT_EDITOR_ROLES,
  eventArtworkInputSchema,
  imageSchema,
  imageUploadInputSchema,
  imageUploadSchema,
} from '@ticketpulse/contracts';
import type { EventView, ImageUpload, ImageView } from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireRole } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { EventsService } from '../application/events.service.js';

import { EventDto } from './event.dto.js';

class ImageUploadInputDto extends createZodDto(imageUploadInputSchema) {}
class ImageUploadDto extends createZodDto(imageUploadSchema) {}
class ImageDto extends createZodDto(imageSchema) {}
class EventArtworkInputDto extends createZodDto(eventArtworkInputSchema) {}

@ApiTags('Events')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiProblems('unauthorized', 'forbidden', 'notFound')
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
  @ApiProblems('conflict')
  complete(
    @Param('eventId') eventId: string,
    @Param('imageId') imageId: string,
  ): Promise<ImageView> {
    return this.events.completeImage(eventId, imageId);
  }

  @Put('artwork')
  @RequireRole(...EVENT_EDITOR_ROLES)
  @ZodResponse({ type: EventDto })
  setArtwork(
    @Param('eventId') eventId: string,
    @Body() body: EventArtworkInputDto,
  ): Promise<EventView> {
    return this.events.setArtwork(eventId, body);
  }
}
