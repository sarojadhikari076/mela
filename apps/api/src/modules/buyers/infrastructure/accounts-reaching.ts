import type { LookupContact } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

/** A contact as a key: an address in lower case or a mobile in E.164, as orders keep them. */
export const contactKey = (contact: LookupContact): string =>
  'email' in contact ? `EMAIL:${contact.email}` : `PHONE:${contact.phone}`;

/**
 * Which accounts reach a contact (ADR 0012, decision 1033): one that signs in with it, proved, and
 * one that proved it with a code. Read when a push is sent (decision 1050), so a contact removed or
 * moved to another account since is pushed only where it is now.
 */
@Injectable()
export class AccountsReaching {
  constructor(private readonly prisma: PrismaService) {}

  /** For each contact's key, the accounts that reach it; a contact nobody reaches has none. */
  async byContact(contacts: readonly LookupContact[]): Promise<Map<string, string[]>> {
    const emails = contacts.flatMap((contact) => ('email' in contact ? [contact.email] : []));
    const phones = contacts.flatMap((contact) => ('phone' in contact ? [contact.phone] : []));
    const reached = new Map<string, Set<string>>();
    const add = (key: string, userId: string) => {
      reached.set(key, (reached.get(key) ?? new Set()).add(userId));
    };

    if (emails.length === 0 && phones.length === 0) {
      return new Map();
    }

    const [signIns, proved] = await Promise.all([
      this.prisma.user.findMany({
        where: {
          disabledAt: null,
          OR: [
            { email: { in: emails }, emailVerified: true },
            { phoneNumber: { in: phones }, phoneNumberVerified: true },
          ],
        },
        select: {
          id: true,
          email: true,
          emailVerified: true,
          phoneNumber: true,
          phoneNumberVerified: true,
        },
      }),
      this.prisma.buyerContact.findMany({
        where: {
          OR: [
            { kind: 'EMAIL', value: { in: emails } },
            { kind: 'PHONE', value: { in: phones } },
          ],
        },
        select: { userId: true, kind: true, value: true },
      }),
    ]);

    for (const { id, email, emailVerified, phoneNumber, phoneNumberVerified } of signIns) {
      if (emailVerified && emails.includes(email)) {
        add(contactKey({ email }), id);
      }

      if (phoneNumber && phoneNumberVerified === true && phones.includes(phoneNumber)) {
        add(contactKey({ phone: phoneNumber }), id);
      }
    }

    for (const { userId, kind, value } of proved) {
      add(kind === 'EMAIL' ? contactKey({ email: value }) : contactKey({ phone: value }), userId);
    }

    return new Map([...reached].map(([key, ids]) => [key, [...ids]]));
  }
}
