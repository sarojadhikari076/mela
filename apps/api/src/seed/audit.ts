import type { PrismaClient } from '@ticketpulse/db';

type SeedAuditLogArgs = { id: string; name: string; email: string };

/** A little history, so the audit log isn't empty. Skipped once anything has been recorded. */
export async function seedAuditLog(
  prisma: PrismaClient,
  organizationId: string,
  actor: SeedAuditLogArgs,
) {
  if (await prisma.auditLog.findFirst({ where: { organizationId } })) {
    return;
  }

  const riverside = await prisma.event.findUniqueOrThrow({
    where: { slug: 'riverside-festival-2027' },
  });
  const steward = await prisma.invitation.findFirstOrThrow({ where: { organizationId } });
  const finance = await prisma.member.findFirstOrThrow({
    where: { organizationId, role: 'finance' },
  });
  const by = { organizationId, actorId: actor.id, actorName: actor.name, actorEmail: actor.email };

  await prisma.auditLog.create({
    data: {
      ...by,
      action: 'EVENT_PUBLISHED',
      targetId: riverside.id,
      targetLabel: riverside.name,
      before: { status: 'DRAFT' },
      after: { status: 'PUBLISHED' },
      ip: '127.0.0.1',
    },
  });
  await prisma.auditLog.create({
    data: {
      ...by,
      action: 'MEMBER_ROLE_CHANGED',
      targetId: finance.id,
      targetLabel: 'Finn Finance',
      before: { role: 'event_manager' },
      after: { role: 'finance' },
      ip: '127.0.0.1',
    },
  });
  await prisma.auditLog.create({
    data: {
      ...by,
      action: 'INVITATION_SENT',
      targetId: steward.id,
      targetLabel: steward.email,
      after: { role: 'door_staff' },
      ip: '127.0.0.1',
    },
  });
}
