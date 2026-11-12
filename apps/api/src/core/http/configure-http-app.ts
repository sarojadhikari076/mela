import type { INestApplication } from '@nestjs/common';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';

import { EnvService } from '../config/env.service.js';

import { useClientAddress } from './client-address.js';
import { closeConnectionsOnceStopped } from './connection-draining.js';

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
  applyApiPrefix(app);
  app.enableCors({
    origin: [env.get('WEB_URL'), env.get('DASHBOARD_URL'), env.get('DOOR_URL')],
    credentials: true,
  });
  // The API only serves JSON. The local Swagger page is the one thing that needs a relaxed CSP.
  app.use(helmet({ contentSecurityPolicy: isDeployed }));
  app.enableShutdownHooks();
  closeConnectionsOnceStopped(app);
}
