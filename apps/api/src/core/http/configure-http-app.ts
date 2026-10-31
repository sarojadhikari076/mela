import type { INestApplication } from '@nestjs/common';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';

import { EnvService } from '../config/env.service.js';

export function applyApiPrefix(app: INestApplication): void {
  app.setGlobalPrefix('v1', { exclude: ['health/live', 'health/ready'] });
}

/** Shared by the real server and the tests, so tests run against the same app. */
export function configureHttpApp(app: INestApplication): void {
  const isDeployed = ['staging', 'production'].includes(app.get(EnvService).get('NODE_ENV'));

  app.useLogger(app.get(Logger));
  applyApiPrefix(app);
  // The API only serves JSON. The local Swagger page is the one thing that needs a relaxed CSP.
  app.use(helmet({ contentSecurityPolicy: isDeployed }));
  app.enableShutdownHooks();
}
