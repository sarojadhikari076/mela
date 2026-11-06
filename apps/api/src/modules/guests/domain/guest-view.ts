import type { GuestView } from '@ticketpulse/contracts';

/**
 * The parts of a guest's order this reads. Structural, because `domain/` holds plain rules and so
 * may not name a Prisma type (doc 05's module boundaries).
 */
type GuestOrderRow = {
  id: string;
  code: string;
  firstName: string;
  lastName: string;
  email: string;
  guestNote: string;
  status: string;
  emailSentAt: Date | null;
  createdAt: Date;
  version: number;
  items: { ticketTypeId: string; nameSnapshot: string; quantity: number }[];
  tickets: { scans: unknown[] }[];
  guestImport: { fileName: string } | null;
};

/**
 * One guest as the list and the download read them. A guest is an order nobody paid for, so a
 * revoked one is a cancelled order, and "checked in" counts the tickets that have been scanned.
 */
export function toGuestView(record: GuestOrderRow): GuestView {
  const [item] = record.items;

  return {
    id: record.id,
    orderCode: record.code,
    firstName: record.firstName,
    lastName: record.lastName,
    email: record.email,
    note: record.guestNote,
    ticketTypeId: item?.ticketTypeId ?? record.id,
    ticketName: item?.nameSnapshot ?? '',
    quantity: item?.quantity ?? 0,
    status: record.status === 'CANCELLED' ? 'REVOKED' : 'ACTIVE',
    checkedIn: record.tickets.filter(({ scans }) => scans.length > 0).length,
    isEmailed: record.emailSentAt !== null,
    importName: record.guestImport?.fileName ?? null,
    addedAt: record.createdAt.toISOString(),
    version: record.version,
  };
}
