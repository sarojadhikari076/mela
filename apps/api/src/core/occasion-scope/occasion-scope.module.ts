import { Global, Module } from '@nestjs/common';

import { FamilyCallers } from '../family-proof/family-callers.js';
import { FamilyProofs } from '../family-proof/family-proofs.js';

import { OccasionContext } from './occasion-context.js';
import { OccasionPrismaService } from './occasion-prisma.service.js';

/**
 * A family's scope (ADR 0013), beside the tenant's. `OccasionGuard` is put on each route by its
 * decorator, and resolved in the module of the route, which must provide `OccasionMemberLookup`:
 * only `occasions` does. `AccountMobiles`, which an account's session needs, `buyers` provides
 * globally (decision 1124).
 */
@Global()
@Module({
  providers: [FamilyProofs, FamilyCallers, OccasionContext, OccasionPrismaService],
  exports: [FamilyProofs, FamilyCallers, OccasionContext, OccasionPrismaService],
})
export class OccasionScopeModule {}
