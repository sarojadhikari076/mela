import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { App } from 'supertest/types.js';

import { configureHttpApp } from '../../src/core/http/configure-http-app.js';
import { HttpAppModule } from '../../src/http-app.module.js';

export async function createHttpApp(): Promise<INestApplication<App>> {
  const moduleRef = await Test.createTestingModule({ imports: [HttpAppModule] }).compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>({ bodyParser: false });

  configureHttpApp(app);
  await app.init();

  return app;
}
