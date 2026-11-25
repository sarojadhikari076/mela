import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

/**
 * Whether a number belongs to any function, as host or co-host, read afresh from the live member
 * rows (K1.2, decisions 922 and 923). Other modules ask it where they asked `FamilyReach` for a
 * booking: a buyer account's mobile opens a family session, and a code may be texted to it.
 */
@Injectable()
export class OccasionReach {
  constructor(private readonly prisma: PrismaService) {}

  async reaches(phone: string): Promise<boolean> {
    return (
      (await this.prisma.occasionMember.count({ where: { phone, removedAt: null }, take: 1 })) > 0
    );
  }
}
