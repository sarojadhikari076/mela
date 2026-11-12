import { createDatabaseAdapter, PrismaClient } from '@mela/db';

/**
 * A Prisma client that records every statement it sends, put in place of `PrismaService` so a test
 * can hold a hot path to a number of round trips. Each one is a network hop to the deployed
 * database, so the count is the cost that a local run, where a query takes microseconds, hides.
 *
 * Counts what Prisma sends, transaction control included, and nothing Redis or Stripe is asked.
 */
export class QueryLog {
  readonly client;
  private statements: string[] = [];

  constructor() {
    this.client = new PrismaClient({
      adapter: createDatabaseAdapter(process.env.DATABASE_URL ?? ''),
      log: [{ emit: 'event', level: 'query' }],
    });
    this.client.$on('query', ({ query }) => {
      this.statements.push(query);
    });
  }

  /** What `work` sent, in order. Nothing else may run on this client meanwhile. */
  async during(work: () => Promise<unknown>): Promise<string[]> {
    this.statements = [];
    await work();

    return [...this.statements];
  }

  /** Nest calls this on the provider it replaces, so the pool closes with the app. */
  onApplicationShutdown(): Promise<void> {
    return this.client.$disconnect();
  }
}
