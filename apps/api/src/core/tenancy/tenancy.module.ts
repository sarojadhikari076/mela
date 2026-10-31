import { Global, Module } from '@nestjs/common';

import { TenantContext } from './tenant-context.js';
import { TenantPrismaService } from './tenant-prisma.service.js';

@Global()
@Module({
  providers: [TenantContext, TenantPrismaService],
  exports: [TenantContext, TenantPrismaService],
})
export class TenancyModule {}
