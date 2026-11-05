import { Global, Module } from '@nestjs/common';
import { ClsModule } from 'nestjs-cls';

import { PrismaService } from './prisma.service.js';

@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
class PrismaModule {}

/**
 * Provides Prisma, and the request-scoped store that `TenantContext` and `AuditLog` read.
 *
 * There is no transactional decorator: every transaction in the API is a `$transaction` whose
 * client is passed to each collaborator by hand. That is explicit at the call site, it works the
 * same for a raw query as for a model call, and `apps/api/test/transactions.test.ts` proves it
 * against PgBouncer in transaction mode. Doc 18, Phase 2, removed the plugin that was wired here
 * and never called.
 */
@Module({
  imports: [PrismaModule, ClsModule.forRoot({ global: true, middleware: { mount: true } })],
  exports: [PrismaModule],
})
export class DatabaseModule {}
