// First, so Sentry wraps everything the process goes on to load.
import './instrument.js';
import 'reflect-metadata';

import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';

import { WorkerAppModule } from './worker-app.module.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.createApplicationContext(WorkerAppModule, { bufferLogs: true });

  app.useLogger(app.get(Logger));
  // Lets running jobs finish before the process exits on a deploy.
  app.enableShutdownHooks();
}

await bootstrap();
