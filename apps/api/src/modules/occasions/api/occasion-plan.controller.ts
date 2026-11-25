import {
  newPlanTaskSchema,
  occasionPlanSchema,
  planTaskChangeSchema,
  planTaskSchema,
  type OccasionPlan,
  type PlanTask,
} from '@mela/contracts';
import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { ApiProblems } from '#core/http/problem-responses.js';
import { RequireOccasion } from '#core/occasion-scope/require-occasion.js';
import { ORDER_LOOKUP_LIMIT } from '#core/rate-limit/rate-limit.module.js';

import { PlanService } from '../application/plan.service.js';

class OccasionPlanDto extends createZodDto(occasionPlanSchema) {}
class NewPlanTaskDto extends createZodDto(newPlanTaskSchema) {}
class PlanTaskChangeDto extends createZodDto(planTaskChangeSchema) {}
class PlanTaskDto extends createZodDto(planTaskSchema) {}

/** A function's plan (K1.5, decision 1110). */
@ApiTags('Occasions')
@Controller('occasions')
export class OccasionPlanController {
  constructor(private readonly plan: PlanService) {}

  /** Every member sees the plan, and who is doing what. */
  @Get(':occasionId/plan')
  @RequireOccasion('VIEW')
  @Throttle(ORDER_LOOKUP_LIMIT)
  @Header('Cache-Control', 'no-store')
  @ZodResponse({ type: OccasionPlanDto })
  @ApiProblems('unauthorized', 'notFound')
  readPlan(@Param('occasionId') _occasionId: string): Promise<OccasionPlan> {
    return this.plan.read();
  }

  /** The kind's checklist, for a plan that has lost some of it or never had it. */
  @Post(':occasionId/plan/suggested')
  @RequireOccasion('PLAN')
  @Throttle(ORDER_LOOKUP_LIMIT)
  @HttpCode(200)
  @ZodResponse({ status: 200, type: OccasionPlanDto })
  @ApiProblems('unauthorized', 'forbidden', 'notFound', 'conflict')
  suggestPlan(@Param('occasionId') _occasionId: string): Promise<OccasionPlan> {
    return this.plan.suggest();
  }

  @Post(':occasionId/plan/tasks')
  @RequireOccasion('PLAN')
  @Throttle(ORDER_LOOKUP_LIMIT)
  @ZodResponse({ status: 201, type: PlanTaskDto })
  @ApiProblems('unauthorized', 'forbidden', 'notFound', 'conflict', 'unprocessable')
  addTask(
    @Param('occasionId') _occasionId: string,
    @Body() body: NewPlanTaskDto,
  ): Promise<PlanTask> {
    return this.plan.add(body);
  }

  /** `PLAN` changes anything; the member a task is given to may tick it off without it. */
  @Patch(':occasionId/plan/tasks/:taskId')
  @RequireOccasion('VIEW')
  @Throttle(ORDER_LOOKUP_LIMIT)
  @ZodResponse({ type: PlanTaskDto })
  @ApiProblems('unauthorized', 'forbidden', 'notFound', 'conflict', 'unprocessable')
  changeTask(
    @Param('occasionId') _occasionId: string,
    @Param('taskId') taskId: string,
    @Body() body: PlanTaskChangeDto,
  ): Promise<PlanTask> {
    return this.plan.change(taskId, body);
  }

  @Delete(':occasionId/plan/tasks/:taskId')
  @RequireOccasion('PLAN')
  @Throttle(ORDER_LOOKUP_LIMIT)
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiProblems('unauthorized', 'forbidden', 'notFound', 'conflict')
  removeTask(
    @Param('occasionId') _occasionId: string,
    @Param('taskId') taskId: string,
  ): Promise<void> {
    return this.plan.remove(taskId);
  }
}
