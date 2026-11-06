// First, so Sentry wraps everything the process goes on to load.
import './instrument.js';
import 'reflect-metadata';

import { NestFactory } from '@nestjs/core';
import { SwaggerModule } from '@nestjs/swagger';

import { EnvService } from '#core/config/env.service.js';
import { configureHttpApp } from '#core/http/configure-http-app.js';
import { createOpenApiDocument } from '#core/http/openapi.js';

import { HttpAppModule } from './http-app.module.js';

async function bootstrap(): Promise<void> {
  // The auth module takes over body parsing, because Better Auth needs the raw stream.
  const app = await NestFactory.create(HttpAppModule, { bodyParser: false, bufferLogs: true });
  const env = app.get(EnvService);

  configureHttpApp(app);

  if (env.get('NODE_ENV') === 'development') {
    SwaggerModule.setup('docs', app, createOpenApiDocument(app));
  }

  await app.listen(env.get('API_PORT'));
}

await bootstrap();
