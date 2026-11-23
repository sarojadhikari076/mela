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
    private readonly overrides: Partial<Env>,
  ) {
    super(config);
  }

  override get<Key extends keyof Env>(key: Key): Env[Key] {
    return this.overrides[key] ?? super.get(key);
  }
}

/**
 * Nepal's wallets and its SMS gateway, each replaced by a test's own fake when given, and the
 * database pool's size.
 *
 * `poolMax: 1` proves a flow never needs a second connection while it holds one: a read on the
 * plain client inside a transaction then waits for a connection that can't come, and fails. A
 * whole run can be held to it with `TEST_DATABASE_POOL_MAX=1`.
 */
type Options = {
  khalti?: KhaltiApi;
  esewa?: EsewaApi;
  sms?: SmsSender;
  poolMax?: number;
  /** Settings this app reads differently from the rest of the run. */
  env?: Partial<Env>;
};

export async function createHttpApp(
  gateway?: StripeApi,
  queries?: QueryLog,
  { khalti, esewa, sms, poolMax = poolMaxOfRun(), env = {} }: Options = {},
): Promise<INestApplication<App>> {
  const builder = Test.createTestingModule({ imports: [HttpAppModule] });
  const overrides: Partial<Env> = {
    DATABASE_URL: process.env.DATABASE_URL ?? '',
    ...(poolMax === undefined ? {} : { DATABASE_POOL_MAX: poolMax }),
    ...env,
  };

  builder.overrideProvider(EnvService).useFactory({
    factory: (config: ConfigService<Env, true>) => new EnvAtBuild(config, overrides),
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

function poolMaxOfRun(): number | undefined {
  const value = process.env.TEST_DATABASE_POOL_MAX;

  return value ? Number(value) : undefined;
}
