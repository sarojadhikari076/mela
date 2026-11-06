import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { ApiCookieAuth, ApiHeader, ApiNoContentResponse, ApiParam, ApiTags } from '@nestjs/swagger';
import {
  categoryInputSchema,
  categoryListSchema,
  categoryOrderSchema,
  categorySchema,
  categoryStarterSchema,
} from '@ticketpulse/contracts';
import type { CategoryList, CategoryView } from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireAbility } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { TicketCategoriesService } from '../application/ticket-categories.service.js';

class CategoryInputDto extends createZodDto(categoryInputSchema) {}
class CategoryDto extends createZodDto(categorySchema) {}
class CategoryListDto extends createZodDto(categoryListSchema) {}
class CategoryOrderDto extends createZodDto(categoryOrderSchema) {}
class CategoryStarterDto extends createZodDto(categoryStarterSchema) {}

@ApiTags('Catalog')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiProblems('unauthorized', 'notFound')
@Controller('organizations/:orgId/events/:eventId/ticket-categories')
export class TicketCategoriesController {
  constructor(private readonly categories: TicketCategoriesService) {}

  @Get()
  @RequireAbility('read', 'Event')
  @ZodResponse({ type: CategoryListDto })
  list(@Param('eventId') eventId: string): Promise<CategoryList> {
    return this.categories.list(eventId);
  }

  @Post()
  @RequireAbility('write', 'Event')
  @ZodResponse({ status: 201, type: CategoryDto })
  @ApiProblems('forbidden')
  create(@Param('eventId') eventId: string, @Body() body: CategoryInputDto): Promise<CategoryView> {
    return this.categories.create(eventId, body);
  }

  @Post('starter')
  @RequireAbility('write', 'Event')
  @ZodResponse({ status: 201, type: CategoryListDto })
  @ApiProblems('forbidden')
  addStarter(
    @Param('eventId') eventId: string,
    @Body() { starter }: CategoryStarterDto,
  ): Promise<CategoryList> {
    return this.categories.addStarter(eventId, starter);
  }

  @Put('order')
  @RequireAbility('write', 'Event')
  @ZodResponse({ type: CategoryListDto })
  @ApiProblems('forbidden')
  reorder(
    @Param('eventId') eventId: string,
    @Body() { categoryIds }: CategoryOrderDto,
  ): Promise<CategoryList> {
    return this.categories.reorder(eventId, categoryIds);
  }

  @Patch(':categoryId')
  @RequireAbility('write', 'Event')
  @ApiHeader({ name: 'If-Match', required: true, description: 'The version being edited' })
  @ZodResponse({ type: CategoryDto })
  @ApiProblems('forbidden', 'conflict', 'preconditionRequired')
  update(
    @Param('eventId') eventId: string,
    @Param('categoryId') categoryId: string,
    @Headers('if-match') ifMatch: string | undefined,
    @Body() body: CategoryInputDto,
  ): Promise<CategoryView> {
    return this.categories.update(eventId, categoryId, ifMatch, body);
  }

  @Delete(':categoryId')
  @HttpCode(204)
  @RequireAbility('write', 'Event')
  @ApiNoContentResponse()
  @ApiProblems('forbidden', 'conflict')
  remove(
    @Param('eventId') eventId: string,
    @Param('categoryId') categoryId: string,
  ): Promise<void> {
    return this.categories.remove(eventId, categoryId);
  }
}
