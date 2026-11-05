import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { signInMethodsSchema, type SignInMethods } from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Public } from '../../../core/authorization/policy.js';
import { EnvService } from '../../../core/config/env.service.js';

class SignInMethodsDto extends createZodDto(signInMethodsSchema) {}

@ApiTags('Identity')
@Controller('sign-in-methods')
export class SignInMethodsController {
  constructor(private readonly env: EnvService) {}

  /** The sign-in page hides a button that would only fail. */
  @Get()
  @Public()
  @ZodResponse({ type: SignInMethodsDto })
  methods(): SignInMethods {
    return {
      google: Boolean(this.env.get('GOOGLE_CLIENT_ID')),
      apple: Boolean(this.env.get('APPLE_CLIENT_ID')),
    };
  }
}
