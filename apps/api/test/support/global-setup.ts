import { execFileSync } from 'node:child_process';
import path from 'node:path';

import { CreateBucketCommand, S3Client } from '@aws-sdk/client-s3';
import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { RedisContainer } from '@testcontainers/redis';
import { GenericContainer, Network, Wait } from 'testcontainers';
import type { TestProject } from 'vitest/node';

const DATABASE = { user: 'ticketpulse', password: 'ticketpulse', name: 'ticketpulse' };
const TEMPLATE_DATABASE = 'ticketpulse_template';
const STORAGE_CONFIG = path.resolve(import.meta.dirname, '../../../../infra/seaweedfs/s3.json');
const STORAGE_PORT = 8333;

/** The same image and access rules as local development. */
export const TEST_STORAGE = {
  accessKeyId: 'ticketpulse',
  secretAccessKey: 'ticketpulse-local-only',
  uploadsBucket: 'ticketpulse-uploads',
  publicBucket: 'ticketpulse-public',
};

declare module 'vitest' {
  // Augmenting another package's types needs declaration merging, which only an interface does.
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- module augmentation
  export interface ProvidedContext {
    databaseUrl: string;
    /** Straight to Postgres, past PgBouncer, for the tests that make a database of their own. */
    directDatabaseUrl: string;
    /** A migrated database nothing connects to, for those tests to clone. */
    templateDatabase: string;
    redisUrl: string;
    storageEndpoint: string;
  }
}

/**
 * Real Postgres and Redis, with PgBouncer in transaction mode between the app and the database.
 * That's the shape of production on Neon, and it's what the database tests need to prove.
 */
export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const network = await new Network().start();

  const postgres = await new PostgreSqlContainer('postgres:18.6-alpine')
    .withUsername(DATABASE.user)
    .withPassword(DATABASE.password)
    .withDatabase(DATABASE.name)
    .withNetwork(network)
    .withNetworkAliases('postgres')
    .start();

  const pgbouncer = await new GenericContainer('edoburu/pgbouncer:v1.26.1-p0')
    .withNetwork(network)
    .withEnvironment({
      DB_HOST: 'postgres',
      DB_PORT: '5432',
      DB_USER: DATABASE.user,
      DB_PASSWORD: DATABASE.password,
      DB_NAME: DATABASE.name,
      AUTH_TYPE: 'scram-sha-256',
      POOL_MODE: 'transaction',
      MAX_CLIENT_CONN: '200',
      DEFAULT_POOL_SIZE: '20',
    })
    .withExposedPorts(5432)
    .withWaitStrategy(Wait.forLogMessage('process up'))
    .start();

  const redis = await new RedisContainer('redis:8.10-alpine')
    .withCommand(['redis-server', '--maxmemory-policy', 'noeviction'])
    .start();

  const storage = await new GenericContainer('chrislusf/seaweedfs:4.50')
    .withCommand([
      'server',
      '-dir=/data',
      '-s3',
      `-s3.port=${String(STORAGE_PORT)}`,
      '-s3.config=/etc/seaweedfs/s3.json',
      '-volume.max=0',
      '-master.volumeSizeLimitMB=256',
    ])
    .withCopyFilesToContainer([{ source: STORAGE_CONFIG, target: '/etc/seaweedfs/s3.json' }])
    .withExposedPorts(STORAGE_PORT)
    .withWaitStrategy(Wait.forHttp('/status', STORAGE_PORT))
    .start();
  const storageEndpoint = `http://${storage.getHost()}:${String(storage.getMappedPort(STORAGE_PORT))}`;
  const { accessKeyId, secretAccessKey, uploadsBucket, publicBucket } = TEST_STORAGE;
  const storageClient = new S3Client({
    endpoint: storageEndpoint,
    region: 'auto',
    forcePathStyle: true,
    credentials: { accessKeyId, secretAccessKey },
  });

  for (const Bucket of [uploadsBucket, publicBucket]) {
    await storageClient.send(new CreateBucketCommand({ Bucket }));
  }

  execFileSync('pnpm', ['--filter', '@ticketpulse/db', 'migrate:deploy'], {
    env: { ...process.env, DIRECT_DATABASE_URL: postgres.getConnectionUri() },
    stdio: 'pipe',
  });

  /**
   * A migrated copy nothing ever connects to, so a test file that needs a world of its own can
   * clone it in about a fifth of a second — `CREATE DATABASE x TEMPLATE …` instead of replaying
   * the whole migration chain, which takes ten seconds a file. See `test/support/database.ts`.
   *
   * PostgreSQL refuses to copy a database that has sessions on it, which is why this is taken
   * here, between the migration finishing and the first test connecting, and why nothing may use
   * the template afterwards.
   */
  await postgres.exec([
    'psql',
    '-U',
    DATABASE.user,
    '-d',
    'postgres',
    '-c',
    `CREATE DATABASE ${TEMPLATE_DATABASE} TEMPLATE ${DATABASE.name}`,
  ]);

  const { user, password, name } = DATABASE;
  const pooledHost = `${pgbouncer.getHost()}:${pgbouncer.getMappedPort(5432)}`;

  project.provide('databaseUrl', `postgresql://${user}:${password}@${pooledHost}/${name}`);
  project.provide('directDatabaseUrl', postgres.getConnectionUri());
  project.provide('templateDatabase', TEMPLATE_DATABASE);
  project.provide('redisUrl', redis.getConnectionUrl());
  project.provide('storageEndpoint', storageEndpoint);

  return async () => {
    await pgbouncer.stop();
    await postgres.stop();
    await redis.stop();
    await storage.stop();
    await network.stop();
  };
}
