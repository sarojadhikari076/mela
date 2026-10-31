-- AlterTable
ALTER TABLE "member" ALTER COLUMN "role" DROP DEFAULT;

-- Prisma can't express this. The list matches ORGANIZATION_ROLES in packages/contracts.
ALTER TABLE "member" ADD CONSTRAINT "member_role_check"
  CHECK ("role" IN ('owner', 'admin', 'event_manager', 'finance', 'door_staff'));
