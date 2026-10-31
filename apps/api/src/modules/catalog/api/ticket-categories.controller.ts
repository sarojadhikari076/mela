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
import {
  ApiConflictResponse,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  categoryInputSchema,
  categoryListSchema,
  categoryOrderSchema,
  categorySchema,
  categoryStarterSchema,
  EVENT_EDITOR_ROLES,
  problemSchema,
} from '@ticketpulse/contracts';
import type { CategoryList, CategoryView } from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireRole } from '../../../core/authorization/policy.js';
import { TicketCategoriesService } from '../application/ticket-categories.service.js';

class CategoryInputDto extends createZodDto(categoryInputSchema) {}
class CategoryDto extends createZodDto(categorySchema) {}
class CategoryListDto extends createZodDto(categoryListSchema) {}
class CategoryOrderDto extends createZodDto(categoryOrderSchema) {}
class CategoryStarterDto extends createZodDto(categoryStarterSchema) {}
class CategoryProblemDto extends createZodDto(problemSchema) {}

@ApiTags('Catalog')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiUnauthorizedResponse({ type: CategoryProblemDto.Output })
@ApiNotFoundResponse({ type: CategoryProblemDto.Output })
@Controller('organizations/:orgId/events/:eventId/ticket-categories')
export class TicketCategoriesController {
  constructor(private readonly categories: TicketCategoriesService) {}

  @Get()
  @RequireRole()
  @ZodResponse({ type: CategoryListDto })
  list(@Param('eventId') eventId: string): Promise<CategoryList> {
    return this.categories.list(eventId);
  }

  @Post()
  @RequireRole(...EVENT_EDITOR_ROLES)
  @ZodResponse({ status: 201, type: CategoryDto })
  @ApiForbiddenResponse({ type: CategoryProblemDto.Output })
  create(@Param('eventId') eventId: string, @Body() body: CategoryInputDto): Promise<CategoryView> {
    return this.categories.create(eventId, body);
  }

  @Post('starter')
  @RequireRole(...EVENT_EDITOR_ROLES)
  @ZodResponse({ status: 201, type: CategoryListDto })
  @ApiForbiddenResponse({ type: CategoryProblemDto.Output })
  addStarter(
    @Param('eventId') eventId: string,
    @Body() { starter }: CategoryStarterDto,
  ): Promise<CategoryList> {
    return this.categories.addStarter(eventId, starter);
  }

  @Put('order')
  @RequireRole(...EVENT_EDITOR_ROLES)
  @ZodResponse({ type: CategoryListDto })
  @ApiForbiddenResponse({ type: CategoryProblemDto.Output })
  reorder(
    @Param('eventId') eventId: string,
    @Body() { categoryIds }: CategoryOrderDto,
  ): Promise<CategoryList> {
    return this.categories.reorder(eventId, categoryIds);
  }

  @Patch(':categoryId')
  @RequireRole(...EVENT_EDITOR_ROLES)
  @ApiHeader({ name: 'If-Match', required: true, description: 'The version being edited' })
  @ZodResponse({ type: CategoryDto })
  @ApiForbiddenResponse({ type: CategoryProblemDto.Output })
  @ApiConflictResponse({ type: CategoryProblemDto.Output })
  @ApiResponse({ status: 428, type: CategoryProblemDto.Output })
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
  @RequireRole(...EVENT_EDITOR_ROLES)
  @ApiNoContentResponse()
  @ApiForbiddenResponse({ type: CategoryProblemDto.Output })
  @ApiConflictResponse({ type: CategoryProblemDto.Output })
  remove(
    @Param('eventId') eventId: string,
    @Param('categoryId') categoryId: string,
  ): Promise<void> {
    return this.categories.remove(eventId, categoryId);
  }
}
