import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

/**
 * Whether a number belongs to any function, as host or co-host, read afresh from the live member
 * rows (K1.2, decisions 922 and 923). Other modules ask it where they asked `FamilyReach` for a
 * booking: a buyer account's mobile opens a family session, and a code may be texted to it. Only
 * functions no palace booking stands behind count: a booking's mirror holds a number the venue
 * typed, which `FamilyReach` alone may let Mela text (decisions 738 and 1113).
 */
@Injectable()
export class OccasionReach {
  constructor(private readonly prisma: PrismaService) {}

  async reaches(phone: string): Promise<boolean> {
    const where = { phone, removedAt: null, occasion: { bookings: { none: {} } } };

    return (await this.prisma.occasionMember.count({ where, take: 1 })) > 0;
  }
}
