import { Module } from '@nestjs/common';
import { AuthModule } from '@thallesp/nestjs-better-auth';

import { EnvService } from '../../core/config/env.service.js';
import { PrismaService } from '../../core/database/prisma.service.js';
import { RedisService } from '../../core/redis/redis.service.js';
import { MeController } from './api/me.controller.js';
import { UserDirectory } from './application/user-directory.js';
import { createAuth } from './infrastructure/create-auth.js';

/**
 * Better Auth inside Nest. `AuthModule` registers a global guard, so every route
 * needs a session unless it opts out with `@AllowAnonymous()`.
 */
@Module({
  imports: [
    AuthModule.forRootAsync({
      inject: [PrismaService, RedisService, EnvService],
      useFactory: (prisma: PrismaService, redis: RedisService, env: EnvService) => ({
        auth: createAuth(prisma, redis, env),
        // Stripe webhook signatures are checked against the raw body.
        bodyParser: { rawBody: true },
      }),
    }),
  ],
  controllers: [MeController],
  providers: [UserDirectory],
  exports: [UserDirectory],
})
export class IdentityModule {}
