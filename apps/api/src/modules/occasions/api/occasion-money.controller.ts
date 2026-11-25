import {
  VENDOR_CATEGORIES,
  budgetLineInputSchema,
  newOccasionVendorSchema,
  newVendorPaymentSchema,
  occasionBudgetSchema,
  occasionVendorChangeSchema,
  occasionVendorListSchema,
  occasionVendorSchema,
  type OccasionBudget,
  type OccasionVendor,
  type OccasionVendorList,
  type VendorCategory,
} from '@mela/contracts';
import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  ParseEnumPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { ApiProblems } from '#core/http/problem-responses.js';
import { RequireOccasion } from '#core/occasion-scope/require-occasion.js';
import { ORDER_LOOKUP_LIMIT } from '#core/rate-limit/rate-limit.module.js';

import { MoneyService } from '../application/money.service.js';

class OccasionVendorListDto extends createZodDto(occasionVendorListSchema) {}
class OccasionVendorDto extends createZodDto(occasionVendorSchema) {}
class NewOccasionVendorDto extends createZodDto(newOccasionVendorSchema) {}
class OccasionVendorChangeDto extends createZodDto(occasionVendorChangeSchema) {}
class NewVendorPaymentDto extends createZodDto(newVendorPaymentSchema) {}
class OccasionBudgetDto extends createZodDto(occasionBudgetSchema) {}
class BudgetLineInputDto extends createZodDto(budgetLineInputSchema) {}

/** A function's vendors, payments and budget (K1.6, decision 1111): a record Mela moves none of. */
@ApiTags('Occasions')
@Controller('occasions')
export class OccasionMoneyController {
  constructor(private readonly money: MoneyService) {}

  /** Every vendor of the function; the sums only for a member with `MONEY`. */
  @Get(':occasionId/vendors')
  @RequireOccasion('VENDORS')
  @Throttle(ORDER_LOOKUP_LIMIT)
  @Header('Cache-Control', 'no-store')
  @ZodResponse({ type: OccasionVendorListDto })
  @ApiProblems('unauthorized', 'forbidden', 'notFound')
  listVendors(@Param('occasionId') _occasionId: string): Promise<OccasionVendorList> {
    return this.money.vendors();
  }

  @Post(':occasionId/vendors')
  @RequireOccasion('VENDORS')
  @Throttle(ORDER_LOOKUP_LIMIT)
  @ZodResponse({ status: 201, type: OccasionVendorDto })
  @ApiProblems('unauthorized', 'forbidden', 'notFound', 'conflict', 'unprocessable')
  addVendor(
    @Param('occasionId') _occasionId: string,
    @Body() body: NewOccasionVendorDto,
  ): Promise<OccasionVendor> {
    return this.money.addVendor(body);
  }

  @Patch(':occasionId/vendors/:vendorId')
  @RequireOccasion('VENDORS')
  @Throttle(ORDER_LOOKUP_LIMIT)
  @ZodResponse({ type: OccasionVendorDto })
  @ApiProblems('unauthorized', 'forbidden', 'notFound', 'conflict', 'unprocessable')
  changeVendor(
    @Param('occasionId') _occasionId: string,
    @Param('vendorId') vendorId: string,
    @Body() body: OccasionVendorChangeDto,
  ): Promise<OccasionVendor> {
    return this.money.changeVendor(vendorId, body);
  }

  @Delete(':occasionId/vendors/:vendorId')
  @RequireOccasion('VENDORS')
  @Throttle(ORDER_LOOKUP_LIMIT)
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiProblems('unauthorized', 'forbidden', 'notFound', 'conflict')
  removeVendor(
    @Param('occasionId') _occasionId: string,
    @Param('vendorId') vendorId: string,
  ): Promise<void> {
    return this.money.removeVendor(vendorId);
  }

  @Post(':occasionId/vendors/:vendorId/payments')
  @RequireOccasion('MONEY')
  @Throttle(ORDER_LOOKUP_LIMIT)
  @ZodResponse({ status: 201, type: OccasionVendorDto })
  @ApiProblems('unauthorized', 'forbidden', 'notFound', 'conflict', 'unprocessable')
  addVendorPayment(
    @Param('occasionId') _occasionId: string,
    @Param('vendorId') vendorId: string,
    @Body() body: NewVendorPaymentDto,
  ): Promise<OccasionVendor> {
    return this.money.addPayment(vendorId, body);
  }

  @Delete(':occasionId/vendors/:vendorId/payments/:paymentId')
  @RequireOccasion('MONEY')
  @Throttle(ORDER_LOOKUP_LIMIT)
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiProblems('unauthorized', 'forbidden', 'notFound', 'conflict')
  removeVendorPayment(
    @Param('occasionId') _occasionId: string,
    @Param('vendorId') vendorId: string,
    @Param('paymentId') paymentId: string,
  ): Promise<void> {
    return this.money.removePayment(vendorId, paymentId);
  }

  @Get(':occasionId/budget')
  @RequireOccasion('MONEY')
  @Throttle(ORDER_LOOKUP_LIMIT)
  @Header('Cache-Control', 'no-store')
  @ZodResponse({ type: OccasionBudgetDto })
  @ApiProblems('unauthorized', 'forbidden', 'notFound')
  readBudget(@Param('occasionId') _occasionId: string): Promise<OccasionBudget> {
    return this.money.budget();
  }

  /** One category's planned sum; null takes the line away. */
  @Put(':occasionId/budget/:category')
  @RequireOccasion('MONEY')
  @Throttle(ORDER_LOOKUP_LIMIT)
  @ZodResponse({ type: OccasionBudgetDto })
  @ApiProblems('unauthorized', 'forbidden', 'notFound', 'conflict', 'unprocessable')
  setBudgetLine(
    @Param('occasionId') _occasionId: string,
    @Param('category', new ParseEnumPipe(VENDOR_CATEGORIES)) category: VendorCategory,
    @Body() body: BudgetLineInputDto,
  ): Promise<OccasionBudget> {
    return this.money.setLine(category, body);
  }
}
