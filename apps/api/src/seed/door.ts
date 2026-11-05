import type { PrismaClient } from '@ticketpulse/db';

/**
 * Dee works Riverside at the main gate, and Moonlight at any door, so the scanner has something to
 * show door staff. Gates and assignments are only added once, and never reset.
 */
export async function seedDoor(prisma: PrismaClient, organizationId: string) {
  const door = await prisma.user.findUniqueOrThrow({ where: { email: 'door@ticketpulse.com' } });
  const riverside = await prisma.event.findUniqueOrThrow({
    where: { slug: 'riverside-festival-2027' },
  });
  const moonlight = await prisma.event.findUniqueOrThrow({
    where: { slug: 'moonlight-jazz-night' },
  });

  if ((await prisma.gate.count({ where: { eventId: riverside.id } })) === 0) {
    const vip = await prisma.ticketType.findMany({
      where: { eventId: riverside.id, name: { startsWith: 'VIP' } },
      select: { id: true },
    });

    await prisma.gate.createMany({
      data: [
        { organizationId, eventId: riverside.id, name: 'Main gate', position: 0 },
        {
          organizationId,
          eventId: riverside.id,
          name: 'VIP entrance',
          position: 1,
          ticketTypeIds: vip.map(({ id }) => id),
        },
      ],
    });
  }

  const main = await prisma.gate.findFirstOrThrow({
    where: { eventId: riverside.id, name: 'Main gate' },
  });

  await prisma.eventStaff.createMany({
    data: [
      {
        organizationId,
        eventId: riverside.id,
        userId: door.id,
        gateIds: [main.id],
        assignedByName: 'Admin',
      },
      { organizationId, eventId: moonlight.id, userId: door.id, assignedByName: 'Admin' },
    ],
    skipDuplicates: true,
  });
}

/**
 * Eve manages Riverside and Community Picnic, and not Moonlight, so signing in as her shows that
 * an event manager sees only their own events (doc 03). Added once, and never reset.
 */
export async function seedEventManagers(prisma: PrismaClient, organizationId: string) {
  const eve = await prisma.user.findUniqueOrThrow({ where: { email: 'manager@ticketpulse.com' } });
  const events = await prisma.event.findMany({
    where: { slug: { in: ['riverside-festival-2027', 'community-picnic'] } },
    select: { id: true },
  });

  await prisma.eventStaff.createMany({
    data: events.map(({ id }) => ({
      organizationId,
      eventId: id,
      userId: eve.id,
      assignedByName: 'Admin',
    })),
    skipDuplicates: true,
  });
}
