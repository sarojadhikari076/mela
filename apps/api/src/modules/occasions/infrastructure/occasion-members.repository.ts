import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import {
  OccasionMemberLookup,
  type OccasionMemberAccess,
} from '#core/occasion-scope/occasion-members.js';

/**
 * Who a proved number is on a function, for `OccasionGuard`: read through `PrismaService` because
 * it decides which function is in context, as the tenant guard reads `Member` (ADR 0013).
 */
@Injectable()
export class OccasionMembersRepository extends OccasionMemberLookup {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  liveMember(occasionId: string, phone: string): Promise<OccasionMemberAccess | null> {
    return this.prisma.occasionMember.findFirst({
      where: { occasionId, phone, removedAt: null },
      select: { id: true, role: true, name: true, permissions: true },
    });
  }
}
