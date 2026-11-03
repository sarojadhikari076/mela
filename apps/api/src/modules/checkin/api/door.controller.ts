import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';
import { ApiCookieAuth, ApiParam, ApiTags } from '@nestjs/swagger';
import {
  assignStaffSchema,
  CHECKIN_ROLES,
  DOOR_MANAGER_ROLES,
  doorEventListSchema,
  eventStaffListSchema,
  gateInputSchema,
  gateListSchema,
  gateSchema,
  type DoorEventList,
  type EventStaffList,
  type GateList,
  type GateView,
} from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireRole } from '../../../core/authorization/policy.js';
import { DoorEventsService } from '../application/door-events.service.js';
import { GatesService } from '../application/gates.service.js';
import { StaffService } from '../application/staff.service.js';

class GateInputDto extends createZodDto(gateInputSchema) {}
class GateDto extends createZodDto(gateSchema) {}
class GateListDto extends createZodDto(gateListSchema) {}
class AssignStaffDto extends createZodDto(assignStaffSchema) {}
class EventStaffListDto extends createZodDto(eventStaffListSchema) {}
class DoorEventListDto extends createZodDto(doorEventListSchema) {}

/** Setting up the door: gates, who works them, and the events a scanner may open. */
@ApiTags('Check-in')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@Controller('organizations/:orgId')
export class DoorController {
  constructor(
    private readonly gates: GatesService,
    private readonly staff: StaffService,
    private readonly doorEvents: DoorEventsService,
  ) {}

  /** Door staff see only their own events here, with only their own gates. */
  @Get('checkin/events')
  @RequireRole(...CHECKIN_ROLES)
  @ZodResponse({ type: DoorEventListDto })
  events(): Promise<DoorEventList> {
    return this.doorEvents.list();
  }

  @Get('events/:eventId/gates')
  @RequireRole(...CHECKIN_ROLES)
  @ZodResponse({ type: GateListDto })
  listGates(@Param('eventId') eventId: string): Promise<GateList> {
    return this.gates.list(eventId);
  }

  @Post('events/:eventId/gates')
  @RequireRole(...DOOR_MANAGER_ROLES)
  @ZodResponse({ type: GateDto, status: 201 })
  createGate(@Param('eventId') eventId: string, @Body() body: GateInputDto): Promise<GateView> {
    return this.gates.create(eventId, body);
  }

  @Patch('events/:eventId/gates/:gateId')
  @RequireRole(...DOOR_MANAGER_ROLES)
  @ZodResponse({ type: GateDto })
  updateGate(
    @Param('eventId') eventId: string,
    @Param('gateId') gateId: string,
    @Body() body: GateInputDto,
  ): Promise<GateView> {
    return this.gates.update(eventId, gateId, body);
  }

  /** Closes it. Scans that name it keep it, so it isn't deleted. */
  @Delete('events/:eventId/gates/:gateId')
  @RequireRole(...DOOR_MANAGER_ROLES)
  @HttpCode(204)
  archiveGate(@Param('eventId') eventId: string, @Param('gateId') gateId: string): Promise<void> {
    return this.gates.archive(eventId, gateId);
  }

  @Get('events/:eventId/staff')
  @RequireRole(...DOOR_MANAGER_ROLES)
  @ZodResponse({ type: EventStaffListDto })
  listStaff(@Param('eventId') eventId: string): Promise<EventStaffList> {
    return this.staff.list(eventId);
  }

  @Put('events/:eventId/staff/:userId')
  @RequireRole(...DOOR_MANAGER_ROLES)
  @ZodResponse({ type: EventStaffListDto })
  assign(
    @Param('eventId') eventId: string,
    @Param('userId') userId: string,
    @Body() body: AssignStaffDto,
  ): Promise<EventStaffList> {
    return this.staff.assign(eventId, userId, body);
  }

  @Delete('events/:eventId/staff/:userId')
  @RequireRole(...DOOR_MANAGER_ROLES)
  @ZodResponse({ type: EventStaffListDto })
  remove(
    @Param('eventId') eventId: string,
    @Param('userId') userId: string,
  ): Promise<EventStaffList> {
    return this.staff.remove(eventId, userId);
  }
}
