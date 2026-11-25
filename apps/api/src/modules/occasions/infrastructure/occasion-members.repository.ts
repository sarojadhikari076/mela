import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import {
  OccasionMemberLookup,
  type OccasionMemberAccess,
} from '#core/occasion-scope/occasion-members.js';

import { OPEN_TO_FAMILY } from './open-to-family.js';

/**
 * Who a proved number is on a function, for `OccasionGuard` and the family page (decision 1118):
 * read through `PrismaService` because it decides which function is in context, as the tenant
 * guard reads `Member` (ADR 0013). A function hidden from its family has nobody on it.
 */
@Injectable()
export class OccasionMembersRepository extends OccasionMemberLookup {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  liveMember(occasionId: string, phone: string): Promise<OccasionMemberAccess | null> {
    return this.prisma.occasionMember.findFirst({
      where: { occasionId, phone, removedAt: null, occasion: OPEN_TO_FAMILY },
      select: { id: true, role: true, name: true, permissions: true },
    });
  }
}
