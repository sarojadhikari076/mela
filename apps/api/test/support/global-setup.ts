import { execFileSync } from 'node:child_process';

import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { RedisContainer } from '@testcontainers/redis';
import { GenericContainer, Network, Wait } from 'testcontainers';
import type { TestProject } from 'vitest/node';

const DATABASE = { user: 'ticketpulse', password: 'ticketpulse', name: 'ticketpulse' };

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string;
    redisUrl: string;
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

  execFileSync('pnpm', ['--filter', '@ticketpulse/db', 'migrate:deploy'], {
    env: { ...process.env, DIRECT_DATABASE_URL: postgres.getConnectionUri() },
    stdio: 'pipe',
  });

  const { user, password, name } = DATABASE;
  const pooledHost = `${pgbouncer.getHost()}:${pgbouncer.getMappedPort(5432)}`;

  project.provide('databaseUrl', `postgresql://${user}:${password}@${pooledHost}/${name}`);
  project.provide('redisUrl', redis.getConnectionUrl());

  return async () => {
    await pgbouncer.stop();
    await postgres.stop();
    await redis.stop();
    await network.stop();
  };
}
