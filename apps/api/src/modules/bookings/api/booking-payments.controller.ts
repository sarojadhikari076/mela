import {
  bookingMoneySchema,
  confirmPaymentInputSchema,
  moneyDueQuerySchema,
  moneyDueSchema,
  recordPaymentInputSchema,
  scheduleInputSchema,
  takingsQuerySchema,
  takingsSchema,
  voidPaymentInputSchema,
  type BookingMoney,
  type MoneyDue,
  type TakingsView,
} from '@mela/contracts';
import { Body, Controller, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiParam, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireAbility, RequireLine } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { BookingMoneyReads } from '../application/booking-money-reads.service.js';
import { BookingPayments } from '../application/booking-payments.service.js';

class ScheduleInputDto extends createZodDto(scheduleInputSchema) {}
class RecordPaymentInputDto extends createZodDto(recordPaymentInputSchema) {}
class ConfirmPaymentInputDto extends createZodDto(confirmPaymentInputSchema) {}
class VoidPaymentInputDto extends createZodDto(voidPaymentInputSchema) {}
class BookingMoneyDto extends createZodDto(bookingMoneySchema) {}
class TakingsQueryDto extends createZodDto(takingsQuerySchema) {}
class TakingsDto extends createZodDto(takingsSchema) {}
class MoneyDueQueryDto extends createZodDto(moneyDueQuerySchema) {}
class MoneyDueDto extends createZodDto(moneyDueSchema) {}

/**
 * A venue's money (doc 22, P1f; decisions 722 to 726): a booking's schedule, payments recorded,
 * the money seen with its receipt, voids, takings by cashier and money due. Finance takes payments,
 * as do owners and admins; event managers read them and agree the schedule (decision 671).
 */
@ApiTags('Bookings')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiProblems('unauthorized', 'forbidden', 'notFound')
@RequireLine('venue')
@Controller('organizations/:orgId/venue')
export class BookingPaymentsController {
  constructor(
    private readonly payments: BookingPayments,
    private readonly reads: BookingMoneyReads,
  ) {}

  @Get('bookings/:bookingId/money')
  @RequireAbility('read', 'Receipt')
  @ZodResponse({ type: BookingMoneyDto })
  money(@Param('bookingId') bookingId: string): Promise<BookingMoney> {
    return this.reads.money(bookingId);
  }

  @Put('bookings/:bookingId/schedule')
  @RequireAbility('write', 'Booking')
  @ZodResponse({ type: BookingMoneyDto })
  @ApiProblems('conflict', 'unprocessable')
  schedule(
    @Param('bookingId') bookingId: string,
    @Body() body: ScheduleInputDto,
  ): Promise<BookingMoney> {
    return this.payments.setSchedule(bookingId, body);
  }

  @Post('bookings/:bookingId/payments')
  @RequireAbility('write', 'Receipt')
  @ZodResponse({ status: 201, type: BookingMoneyDto })
  @ApiProblems('conflict', 'unprocessable')
  record(
    @Param('bookingId') bookingId: string,
    @Body() body: RecordPaymentInputDto,
  ): Promise<BookingMoney> {
    return this.payments.recordPayment(bookingId, body);
  }

  @Post('bookings/:bookingId/payments/:paymentId/confirm')
  @RequireAbility('write', 'Receipt')
  @HttpCode(200)
  @ZodResponse({ status: 200, type: BookingMoneyDto })
  @ApiProblems('conflict')
  confirm(
    @Param('bookingId') bookingId: string,
    @Param('paymentId') paymentId: string,
    @Body() body: ConfirmPaymentInputDto,
  ): Promise<BookingMoney> {
    return this.payments.confirm(bookingId, paymentId, body);
  }

  @Post('bookings/:bookingId/payments/:paymentId/void')
  @RequireAbility('write', 'Receipt')
  @HttpCode(200)
  @ZodResponse({ status: 200, type: BookingMoneyDto })
  @ApiProblems('conflict', 'unprocessable')
  void(
    @Param('bookingId') bookingId: string,
    @Param('paymentId') paymentId: string,
    @Body() body: VoidPaymentInputDto,
  ): Promise<BookingMoney> {
    return this.payments.void(bookingId, paymentId, body);
  }

  @Get('takings')
  @RequireAbility('read', 'Receipt')
  @ZodResponse({ type: TakingsDto })
  takings(@Query() query: TakingsQueryDto): Promise<TakingsView> {
    return this.reads.takings(query);
  }

  @Get('money-due')
  @RequireAbility('read', 'Receipt')
  @ZodResponse({ type: MoneyDueDto })
  moneyDue(@Query() { by }: MoneyDueQueryDto): Promise<MoneyDue> {
    return this.reads.moneyDue(by);
  }
}
