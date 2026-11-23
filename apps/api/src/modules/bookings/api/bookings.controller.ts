import {
  appointmentInputSchema,
  bookingDetailsInputSchema,
  bookingListQuerySchema,
  bookingListSchema,
  bookingSchema,
  calendarQuerySchema,
  calendarSchema,
  cancelBookingInputSchema,
  cancellationPreviewSchema,
  enquiryInputSchema,
  guaranteeInputSchema,
  slotSchema,
} from '@mela/contracts';
import type { BookingList, BookingView, Calendar, CancellationPreview } from '@mela/contracts';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiCookieAuth, ApiParam, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { z } from 'zod';

import { RequireAbility, RequireLine } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { BookingChanges } from '../application/booking-changes.service.js';
import { BookingHolds } from '../application/booking-holds.service.js';
import { BookingsService } from '../application/bookings.service.js';
import { CalendarService } from '../application/calendar.service.js';

class EnquiryInputDto extends createZodDto(enquiryInputSchema) {}
class BookingDetailsInputDto extends createZodDto(bookingDetailsInputSchema) {}
class SlotDto extends createZodDto(slotSchema) {}
class GuaranteeInputDto extends createZodDto(guaranteeInputSchema) {}
class CancelBookingInputDto extends createZodDto(cancelBookingInputSchema) {}
class CancellationPreviewDto extends createZodDto(cancellationPreviewSchema) {}
class AppointmentInputDto extends createZodDto(appointmentInputSchema) {}
class AppointmentDoneDto extends createZodDto(z.strictObject({ done: z.boolean() })) {}
class BookingListQueryDto extends createZodDto(bookingListQuerySchema) {}
class BookingDto extends createZodDto(bookingSchema) {}
class BookingListDto extends createZodDto(bookingListSchema) {}
class CalendarQueryDto extends createZodDto(calendarQuerySchema) {}
class CalendarDto extends createZodDto(calendarSchema) {}

/**
 * A venue's bookings and its calendar (doc 22, P1d). Only for an organisation that offers a venue
 * (decision 670). Everyone on the venue's side reads them; owners, admins and event managers log
 * enquiries, hold halls and keep appointments (decision 671). A booking of another venue, or none,
 * is one 404.
 */
@ApiTags('Bookings')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiProblems('unauthorized', 'forbidden', 'notFound')
@RequireLine('venue')
@Controller('organizations/:orgId/venue')
export class BookingsController {
  constructor(
    private readonly bookings: BookingsService,
    private readonly holds: BookingHolds,
    private readonly changes: BookingChanges,
    private readonly calendar: CalendarService,
  ) {}

  @Get('calendar')
  @RequireAbility('read', 'Booking')
  @ZodResponse({ type: CalendarDto })
  month(@Query() query: CalendarQueryDto): Promise<Calendar> {
    return this.calendar.month(query);
  }

  @Get('bookings')
  @RequireAbility('read', 'Booking')
  @ZodResponse({ type: BookingListDto })
  list(@Query() query: BookingListQueryDto): Promise<BookingList> {
    return this.bookings.list(query);
  }

  @Post('bookings')
  @RequireAbility('write', 'Booking')
  @ZodResponse({ status: 201, type: BookingDto })
  @ApiProblems('conflict', 'unprocessable')
  logEnquiry(@Body() body: EnquiryInputDto): Promise<BookingView> {
    return this.bookings.logEnquiry(body);
  }

  @Get('bookings/:bookingId')
  @RequireAbility('read', 'Booking')
  @ZodResponse({ type: BookingDto })
  get(@Param('bookingId') bookingId: string): Promise<BookingView> {
    return this.bookings.get(bookingId);
  }

  @Patch('bookings/:bookingId')
  @RequireAbility('write', 'Booking')
  @ZodResponse({ type: BookingDto })
  @ApiProblems('conflict', 'unprocessable')
  changeDetails(
    @Param('bookingId') bookingId: string,
    @Body() body: BookingDetailsInputDto,
  ): Promise<BookingView> {
    return this.bookings.changeDetails(bookingId, body);
  }

  @Post('bookings/:bookingId/hold')
  @RequireAbility('write', 'Booking')
  @HttpCode(200)
  @ZodResponse({ status: 200, type: BookingDto })
  @ApiProblems('conflict', 'unprocessable')
  hold(@Param('bookingId') bookingId: string, @Body() body: SlotDto): Promise<BookingView> {
    return this.holds.hold(bookingId, body);
  }

  @Post('bookings/:bookingId/release')
  @RequireAbility('write', 'Booking')
  @HttpCode(200)
  @ZodResponse({ status: 200, type: BookingDto })
  @ApiProblems('conflict')
  release(@Param('bookingId') bookingId: string): Promise<BookingView> {
    return this.holds.release(bookingId);
  }

  @Get('bookings/:bookingId/cancellation')
  @RequireAbility('read', 'Booking')
  @ZodResponse({ type: CancellationPreviewDto })
  cancellationPreview(@Param('bookingId') bookingId: string): Promise<CancellationPreview> {
    return this.changes.cancellationPreview(bookingId);
  }

  @Post('bookings/:bookingId/cancel')
  @RequireAbility('write', 'Booking')
  @HttpCode(200)
  @ZodResponse({ status: 200, type: BookingDto })
  @ApiProblems('conflict')
  cancel(
    @Param('bookingId') bookingId: string,
    @Body() { reason }: CancelBookingInputDto,
  ): Promise<BookingView> {
    return this.changes.cancel(bookingId, reason);
  }

  @Post('bookings/:bookingId/move')
  @RequireAbility('write', 'Booking')
  @HttpCode(200)
  @ZodResponse({ status: 200, type: BookingDto })
  @ApiProblems('conflict', 'unprocessable')
  move(@Param('bookingId') bookingId: string, @Body() body: SlotDto): Promise<BookingView> {
    return this.changes.move(bookingId, body);
  }

  @Put('bookings/:bookingId/guarantee')
  @RequireAbility('write', 'Booking')
  @ZodResponse({ type: BookingDto })
  @ApiProblems('conflict', 'unprocessable')
  changeGuarantee(
    @Param('bookingId') bookingId: string,
    @Body() { plates }: GuaranteeInputDto,
  ): Promise<BookingView> {
    return this.changes.changeGuarantee(bookingId, plates);
  }

  @Post('bookings/:bookingId/waitlist')
  @RequireAbility('write', 'Booking')
  @HttpCode(200)
  @ZodResponse({ status: 200, type: BookingDto })
  @ApiProblems('conflict', 'unprocessable')
  joinWaitlist(@Param('bookingId') bookingId: string, @Body() body: SlotDto): Promise<BookingView> {
    return this.bookings.joinWaitlist(bookingId, body);
  }

  @Delete('bookings/:bookingId/waitlist/:entryId')
  @RequireAbility('write', 'Booking')
  @HttpCode(200)
  @ZodResponse({ status: 200, type: BookingDto })
  @ApiProblems('conflict')
  leaveWaitlist(
    @Param('bookingId') bookingId: string,
    @Param('entryId') entryId: string,
  ): Promise<BookingView> {
    return this.bookings.leaveWaitlist(bookingId, entryId);
  }

  @Post('bookings/:bookingId/appointments')
  @RequireAbility('write', 'Booking')
  @HttpCode(200)
  @ZodResponse({ status: 200, type: BookingDto })
  @ApiProblems('conflict')
  addAppointment(
    @Param('bookingId') bookingId: string,
    @Body() body: AppointmentInputDto,
  ): Promise<BookingView> {
    return this.bookings.addAppointment(bookingId, body);
  }

  @Patch('bookings/:bookingId/appointments/:appointmentId')
  @RequireAbility('write', 'Booking')
  @ZodResponse({ type: BookingDto })
  @ApiProblems('conflict')
  markAppointment(
    @Param('bookingId') bookingId: string,
    @Param('appointmentId') appointmentId: string,
    @Body() { done }: AppointmentDoneDto,
  ): Promise<BookingView> {
    return this.bookings.markAppointment(bookingId, appointmentId, done);
  }

  @Delete('bookings/:bookingId/appointments/:appointmentId')
  @RequireAbility('write', 'Booking')
  @HttpCode(200)
  @ZodResponse({ status: 200, type: BookingDto })
  @ApiProblems('conflict')
  removeAppointment(
    @Param('bookingId') bookingId: string,
    @Param('appointmentId') appointmentId: string,
  ): Promise<BookingView> {
    return this.bookings.removeAppointment(bookingId, appointmentId);
  }
}
