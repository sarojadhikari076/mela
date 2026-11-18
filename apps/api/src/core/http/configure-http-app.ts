import type { INestApplication } from '@nestjs/common';
import type { CorsOptionsDelegate } from '@nestjs/common/interfaces/external/cors-options.interface.js';
import type { Request } from 'express';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';

import { EnvService } from '../config/env.service.js';

import { appOrigins } from './app-origins.js';
import { useClientAddress } from './client-address.js';
import { closeConnectionsOnceStopped } from './connection-draining.js';
import { forgetStorefrontSessions } from './storefront-sessions.js';

export function applyApiPrefix(app: INestApplication): void {
  app.setGlobalPrefix('v1', { exclude: ['health/live', 'health/ready'] });
}

/** Shared by the real server and the tests, so tests run against the same app. */
export function configureHttpApp(app: INestApplication): void {
  const env = app.get(EnvService);
  const isDeployed = ['staging', 'production'].includes(env.get('NODE_ENV'));

  app.useLogger(app.get(Logger));
  // First, so everything after it, Better Auth included, sees the same client address.
  useClientAddress(app);
  // Before Better Auth and the guards, so nothing after it sees a session from the storefront.
  forgetStorefrontSessions(app);
  applyApiPrefix(app);
  // Credentials only for the apps people sign in to, so a script on the storefront can't read
  // what a signed-in organiser's cookie would fetch from the dashboard's proxy (decision 733).
  const origins = appOrigins(env);

  const corsFor: CorsOptionsDelegate<Request> = (request, answer) => {
    const origin = request.header('origin') ?? '';

    answer(null, {
      origin: origins.all.includes(origin),
      credentials: origins.signedIn.includes(origin),
    });
  };

  app.enableCors(corsFor);
  // The API only serves JSON. The local Swagger page is the one thing that needs a relaxed CSP.
  app.use(helmet({ contentSecurityPolicy: isDeployed }));
  app.enableShutdownHooks();
  closeConnectionsOnceStopped(app);
}
