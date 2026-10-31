import { Module } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { ZodSerializerInterceptor, ZodValidationPipe } from 'nestjs-zod';

import { CoreModule } from './core/core.module.js';
import { HealthModule } from './core/health/health.module.js';
import { ProblemDetailsFilter } from './core/http/problem-details.filter.js';
import { IdentityModule } from './modules/identity/index.js';

@Module({
  imports: [CoreModule, HealthModule, IdentityModule],
  providers: [
    { provide: APP_PIPE, useClass: ZodValidationPipe },
    { provide: APP_INTERCEPTOR, useClass: ZodSerializerInterceptor },
    { provide: APP_FILTER, useClass: ProblemDetailsFilter },
  ],
})
export class HttpAppModule {}
