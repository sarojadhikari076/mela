import { Module } from '@nestjs/common';
import { AuthModule } from '@thallesp/nestjs-better-auth';

import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { RedisService } from '#core/redis/redis.service.js';

import { MyPasswordController } from './api/my-password.controller.js';
import { MyPreferencesController } from './api/my-preferences.controller.js';
import { MySessionsController } from './api/my-sessions.controller.js';
import { SignInMethodsController } from './api/sign-in-methods.controller.js';
import { AccountControls } from './application/account-controls.js';
import { FirstPassword } from './application/first-password.js';
import { PersonalPreferences } from './application/personal-preferences.js';
import { SignInMethodPolicy } from './application/sign-in-method-policy.js';
import { SignedInDevices } from './application/signed-in-devices.service.js';
import { TwoFactorPolicy } from './application/two-factor-policy.js';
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
        // The API's own CORS answers every origin (decision 733); trusted origins are per call.
        disableTrustedOriginsCors: true,
        // Stripe webhook signatures are checked against the raw body. A guest list upload is the
        // largest body any route takes, so the limit fits it (decision 239).
        bodyParser: { rawBody: true, json: { limit: '1mb' } },
      }),
    }),
  ],
  controllers: [
    SignInMethodsController,
    MySessionsController,
    MyPreferencesController,
    MyPasswordController,
  ],
  providers: [
    UserDirectory,
    TwoFactorPolicy,
    AccountControls,
    SignedInDevices,
    PersonalPreferences,
    SignInMethodPolicy,
    FirstPassword,
  ],
  exports: [
    UserDirectory,
    TwoFactorPolicy,
    SignInMethodPolicy,
    AccountControls,
    PersonalPreferences,
  ],
})
export class IdentityModule {}
