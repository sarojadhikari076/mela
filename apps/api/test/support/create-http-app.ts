import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { App } from 'supertest/types.js';

import { configureHttpApp } from '../../src/core/http/configure-http-app.js';
import { HttpAppModule } from '../../src/http-app.module.js';
import { PaymentGateway } from '../../src/modules/payments/index.js';

export async function createHttpApp(gateway?: PaymentGateway): Promise<INestApplication<App>> {
  const builder = Test.createTestingModule({ imports: [HttpAppModule] });

  if (gateway) {
    builder.overrideProvider(PaymentGateway).useValue(gateway);
  }

  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>({ bodyParser: false });

  configureHttpApp(app);
  await app.init();

  return app;
}
