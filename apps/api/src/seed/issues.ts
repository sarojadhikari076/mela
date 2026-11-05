import type { PrismaClient } from '@ticketpulse/db';

import { USERS } from './shared.js';

/**
 * Riverside's issues inbox: a lost camera waiting for a reply, the camera handed in, an access
 * problem being worked, and a safety report already resolved. The two camera reports are left
 * unlinked, so the owner can match them. Safe to repeat: each is added only if it's missing.
 */
export async function seedIssues(prisma: PrismaClient, organizationId: string) {
  const event = await prisma.event.findUniqueOrThrow({
    where: { slug: 'riverside-festival-2027' },
  });

  const manager = await prisma.user.findUniqueOrThrow({ where: { email: USERS[1].email } });
  const door = await prisma.user.findUniqueOrThrow({ where: { email: USERS[3].email } });
  const ago = (hours: number) => new Date(Date.now() - hours * 60 * 60 * 1000);
  const reporter = (name: string, email: string) => ({
    source: 'PUBLIC' as const,
    reporterName: name,
    reporterEmail: email,
  });
  const issues = [
    {
      reference: 'IR-SEEDA2',
      kind: 'LOST_ITEM' as const,
      summary: 'Lost a black Canon camera',
      item: 'Black Canon camera in a grey case',
      location: 'Near the food court',
      happenedWhen: 'Saturday, around 6pm',
      details: 'It has a strap with a red tag. My name is on a sticker under the lens cap.',
      ...reporter('Priya Shah', 'priya.shah@example.com'),
      needsReply: true,
      createdAt: ago(5),
      messages: [],
    },
    {
      reference: 'IR-SEEDB3',
      kind: 'FOUND_ITEM' as const,
      summary: 'Camera handed in at the information tent',
      item: 'Black camera, grey case',
      location: 'Information tent, main gate',
      happenedWhen: '',
      details: 'Handed in by a steward. Kept in the lost property box.',
      source: 'STAFF' as const,
      reporterName: '',
      reporterEmail: '',
      needsReply: false,
      createdAt: ago(3),
      messages: [
        {
          authorType: 'SYSTEM' as const,
          authorId: door.id,
          authorName: door.name,
          body: `${door.name} logged this`,
          isInternal: true,
        },
      ],
    },
    {
      reference: 'IR-SEEDC4',
      kind: 'ACCESSIBILITY' as const,
      summary: 'Ramp to the viewing platform is blocked',
      item: '',
      location: 'Accessible viewing platform, stage left',
      happenedWhen: 'Just now',
      details:
        'Bins have been left across the bottom of the ramp, so wheelchair users can’t get up.',
      ...reporter('Tom Okafor', 'tom.okafor@example.com'),
      status: 'IN_PROGRESS' as const,
      assigneeId: manager.id,
      assigneeName: manager.name,
      needsReply: false,
      createdAt: ago(2),
      messages: [
        {
          authorType: 'STAFF' as const,
          authorId: manager.id,
          authorName: manager.name,
          body: 'Thanks Tom, we’re sending the site crew over now.',
          isInternal: false,
        },
        {
          authorType: 'SYSTEM' as const,
          authorId: manager.id,
          authorName: manager.name,
          body: `${manager.name} marked this in progress`,
          isInternal: false,
        },
        {
          authorType: 'STAFF' as const,
          authorId: manager.id,
          authorName: manager.name,
          body: 'Asked the site lead to keep the ramp clear for the rest of the weekend.',
          isInternal: true,
        },
      ],
    },
    {
      reference: 'IR-SEEDD5',
      kind: 'SAFETY' as const,
      summary: 'Broken glass by the front barrier',
      item: '',
      location: 'Main stage, front left',
      happenedWhen: 'Friday night',
      details: 'Someone dropped a glass bottle and it smashed on the walkway.',
      ...reporter('Jess Lin', 'jess.lin@example.com'),
      priority: 'URGENT' as const,
      status: 'RESOLVED' as const,
      resolvedAt: ago(20),
      needsReply: false,
      createdAt: ago(22),
      messages: [
        {
          authorType: 'STAFF' as const,
          authorId: manager.id,
          authorName: manager.name,
          body: 'Thank you. Cleaners have swept the area and we’ve checked the barrier.',
          isInternal: false,
        },
        {
          authorType: 'SYSTEM' as const,
          authorId: manager.id,
          authorName: manager.name,
          body: `${manager.name} marked this resolved`,
          isInternal: false,
        },
      ],
    },
  ];

  const existing = new Set(
    (
      await prisma.issue.findMany({
        where: { reference: { in: issues.map(({ reference }) => reference) } },
        select: { reference: true },
      })
    ).map(({ reference }) => reference),
  );

  // One at a time and by reference, so a run that stopped part way finishes the rest.
  for (const { messages, createdAt, ...issue } of issues) {
    if (existing.has(issue.reference)) {
      continue;
    }

    await prisma.issue.create({
      data: {
        ...issue,
        organizationId,
        eventId: event.id,
        createdAt,
        lastActivityAt: createdAt,
        messages: {
          // The organisation comes from the issue, through the relation's composite key.
          create: messages.map((message, index) => ({
            ...message,
            eventId: event.id,
            createdAt: new Date(createdAt.getTime() + (index + 1) * 10 * 60 * 1000),
          })),
        },
      },
    });
  }
}
