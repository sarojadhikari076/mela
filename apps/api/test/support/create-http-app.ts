import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import type { App } from 'supertest/types.js';

import type { Env } from '#core/config/env.js';
import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { configureHttpApp } from '#core/http/configure-http-app.js';
import { SmsSender } from '#core/sms/sms-sender.js';

import { HttpAppModule } from '../../src/http-app.module.js';
import { EsewaApi, KhaltiApi, StripeApi } from '../../src/modules/payments/index.js';

import type { QueryLog } from './query-log.js';

/**
 * The database as it is when the app is built. `ConfigModule` validates the environment once, when
 * its module is first imported, which is before `useOwnDatabase` points `DATABASE_URL` at a file's
 * own database. Without this, those files' apps would stay on the shared one, and their sweeps, run
 * with the clock moved forward, would expire and refund other files' rows mid-test.
 */
class EnvAtBuild extends EnvService {
  constructor(
    config: ConfigService<Env, true>,
    private readonly databaseUrl: string,
  ) {
    super(config);
  }

  override get<Key extends keyof Env>(key: Key): Env[Key] {
    return key === 'DATABASE_URL' ? (this.databaseUrl as Env[Key]) : super.get(key);
  }
}

/** Nepal's wallets and its SMS gateway, each replaced by a test's own fake when given. */
type Wallets = { khalti?: KhaltiApi; esewa?: EsewaApi; sms?: SmsSender };

export async function createHttpApp(
  gateway?: StripeApi,
  queries?: QueryLog,
  { khalti, esewa, sms }: Wallets = {},
): Promise<INestApplication<App>> {
  const builder = Test.createTestingModule({ imports: [HttpAppModule] });
  const databaseUrl = process.env.DATABASE_URL ?? '';

  builder.overrideProvider(EnvService).useFactory({
    factory: (config: ConfigService<Env, true>) => new EnvAtBuild(config, databaseUrl),
    inject: [ConfigService],
  });

  if (gateway) {
    builder.overrideProvider(StripeApi).useValue(gateway);
  }

  if (khalti) {
    builder.overrideProvider(KhaltiApi).useValue(khalti);
  }

  if (esewa) {
    builder.overrideProvider(EsewaApi).useValue(esewa);
  }

  if (sms) {
    builder.overrideProvider(SmsSender).useValue(sms);
  }

  if (queries) {
    // Lifecycle hooks are called on the value, so `onApplicationShutdown` reaches the log, not the client.
    builder.overrideProvider(PrismaService).useValue(
      Object.assign(queries.client, {
        onApplicationShutdown: () => queries.onApplicationShutdown(),
      }),
    );
  }

  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>({ bodyParser: false });

  configureHttpApp(app);
  await app.init();

  return app;
}
