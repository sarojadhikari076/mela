import {
  applyPromoCodeSchema,
  checkoutDetailsSchema,
  checkoutPaymentSchema,
  checkoutSchema,
  createCheckoutSchema,
  createdCheckoutSchema,
  phoneCodeRequestSchema,
  phoneCodeVerifySchema,
  startPaymentSchema,
} from '@mela/contracts';
import type { CheckoutPayment, CheckoutView, CreatedCheckout } from '@mela/contracts';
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
} from '@nestjs/common';
import { ApiHeader, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Public } from '#core/authorization/policy.js';
import { CLIENT_ADDRESS_HEADER } from '#core/http/client-address.js';
import { ApiProblems } from '#core/http/problem-responses.js';
import {
  CHECKOUT_LIMIT,
  PAYMENT_LIMIT,
  PHONE_CODE_LIMIT,
  PROMO_CODE_LIMIT,
} from '#core/rate-limit/rate-limit.module.js';

import { CheckoutPayments } from '../application/checkout-payments.service.js';
import { CheckoutPhone } from '../application/checkout-phone.service.js';
import { CheckoutsService } from '../application/checkouts.service.js';

const TOKEN_HEADER = 'x-checkout-token';

class CreateCheckoutDto extends createZodDto(createCheckoutSchema) {}
class CreatedCheckoutDto extends createZodDto(createdCheckoutSchema) {}
class CheckoutDto extends createZodDto(checkoutSchema) {}
class CheckoutDetailsDto extends createZodDto(checkoutDetailsSchema) {}
class ApplyPromoCodeDto extends createZodDto(applyPromoCodeSchema) {}
class CheckoutPaymentDto extends createZodDto(checkoutPaymentSchema) {}
class StartPaymentDto extends createZodDto(startPaymentSchema) {}
class PhoneCodeRequestDto extends createZodDto(phoneCodeRequestSchema) {}
class PhoneCodeVerifyDto extends createZodDto(phoneCodeVerifySchema) {}

/** Public, because buyers have no accounts. Every route but `create` needs the signed token. */
@ApiTags('Checkout')
@ApiProblems('notFound', 'conflict', 'unprocessable')
@Controller('checkouts')
export class CheckoutsController {
  constructor(
    private readonly checkouts: CheckoutsService,
    private readonly payments: CheckoutPayments,
    private readonly phones: CheckoutPhone,
  ) {}

  @Post()
  @Public()
  @Throttle(CHECKOUT_LIMIT)
  @ZodResponse({ status: 201, type: CreatedCheckoutDto })
  @ApiProblems('tooManyRequests')
  create(
    @Body() body: CreateCheckoutDto,
    @Headers(CLIENT_ADDRESS_HEADER) clientAddress: string | undefined,
  ): Promise<CreatedCheckout> {
    return this.checkouts.create(body, clientAddress ?? '');
  }

  @Get(':id')
  @Public()
  @ApiHeader({ name: TOKEN_HEADER, required: true })
  @ZodResponse({ type: CheckoutDto })
  find(
    @Param('id') id: string,
    @Headers(TOKEN_HEADER) token: string | undefined,
  ): Promise<CheckoutView> {
    return this.checkouts.find(id, token);
  }

  @Patch(':id')
  @Public()
  @ApiHeader({ name: TOKEN_HEADER, required: true })
  @ZodResponse({ type: CheckoutDto })
  saveDetails(
    @Param('id') id: string,
    @Headers(TOKEN_HEADER) token: string | undefined,
    @Body() body: CheckoutDetailsDto,
  ): Promise<CheckoutView> {
    return this.checkouts.saveDetails(id, token, body);
  }

  @Post(':id/promo-code')
  @Public()
  @Throttle(PROMO_CODE_LIMIT)
  @HttpCode(200)
  @ApiHeader({ name: TOKEN_HEADER, required: true })
  @ZodResponse({ status: 200, type: CheckoutDto })
  applyPromoCode(
    @Param('id') id: string,
    @Headers(TOKEN_HEADER) token: string | undefined,
    @Body() { code }: ApplyPromoCodeDto,
  ): Promise<CheckoutView> {
    return this.checkouts.applyPromoCode(id, token, code);
  }

  @Delete(':id/promo-code')
  @Public()
  @ApiHeader({ name: TOKEN_HEADER, required: true })
  @ZodResponse({ type: CheckoutDto })
  removePromoCode(
    @Param('id') id: string,
    @Headers(TOKEN_HEADER) token: string | undefined,
  ): Promise<CheckoutView> {
    return this.checkouts.removePromoCode(id, token);
  }

  /** Texts a code to prove the number tickets will go to (decision 448). Each is a paid SMS. */
  @Post(':id/phone-code')
  @Public()
  @Throttle(PHONE_CODE_LIMIT)
  @HttpCode(200)
  @ApiHeader({ name: TOKEN_HEADER, required: true })
  @ZodResponse({ status: 200, type: CheckoutDto })
  @ApiProblems('tooManyRequests', 'unavailable')
  requestPhoneCode(
    @Param('id') id: string,
    @Headers(TOKEN_HEADER) token: string | undefined,
    @Body() body: PhoneCodeRequestDto,
  ): Promise<CheckoutView> {
    return this.phones.requestCode(id, token, body);
  }

  @Post(':id/phone-code/verify')
  @Public()
  @Throttle(PHONE_CODE_LIMIT)
  @HttpCode(200)
  @ApiHeader({ name: TOKEN_HEADER, required: true })
  @ZodResponse({ status: 200, type: CheckoutDto })
  @ApiProblems('tooManyRequests')
  verifyPhoneCode(
    @Param('id') id: string,
    @Headers(TOKEN_HEADER) token: string | undefined,
    @Body() body: PhoneCodeVerifyDto,
  ): Promise<CheckoutView> {
    return this.phones.verifyCode(id, token, body);
  }

  @Post(':id/payment')
  @Public()
  @Throttle(PAYMENT_LIMIT)
  @HttpCode(200)
  @ApiHeader({ name: TOKEN_HEADER, required: true })
  @ZodResponse({ status: 200, type: CheckoutPaymentDto })
  startPayment(
    @Param('id') id: string,
    @Headers(TOKEN_HEADER) token: string | undefined,
    @Body() body: StartPaymentDto,
  ): Promise<CheckoutPayment> {
    return this.payments.startPayment(id, token, body);
  }

  @Post(':id/payment/confirm')
  @Public()
  @Throttle(PAYMENT_LIMIT)
  @HttpCode(200)
  @ApiHeader({ name: TOKEN_HEADER, required: true })
  @ZodResponse({ status: 200, type: CheckoutDto })
  confirmPayment(
    @Param('id') id: string,
    @Headers(TOKEN_HEADER) token: string | undefined,
  ): Promise<CheckoutView> {
    return this.payments.confirmPayment(id, token);
  }

  @Delete(':id')
  @Public()
  @HttpCode(204)
  @ApiHeader({ name: TOKEN_HEADER, required: true })
  @ApiNoContentResponse()
  cancel(@Param('id') id: string, @Headers(TOKEN_HEADER) token: string | undefined): Promise<void> {
    return this.checkouts.cancel(id, token);
  }
}
