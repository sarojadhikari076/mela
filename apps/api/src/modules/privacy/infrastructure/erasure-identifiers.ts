import type { Prisma } from '@mela/db';

import { spellingsOf } from '#core/sms/phone-numbers.js';

import type { BuyerKeys } from './buyer-keys.js';

/** What a person's free text may name them by, read before anything is changed. */
export type Identifiers = {
  /** Every address on their rows, which become the pseudonym's. */
  emails: string[];
  /** Names and every spelling of their numbers, which become `ERASED_NAME`. */
  others: string[];
};

type Reader = Pick<Prisma.TransactionClient, 'order' | 'checkout' | 'issue'>;

/** Longest first, so a full name is taken out before either half of it is. */
const byLength = (a: string, b: string) => b.length - a.length;

/**
 * Every spelling of this person that free text might hold, read before anything is changed. The
 * names and numbers come from their own rows, because that is where they typed them; a number
 * is also looked for as people write it at home, `07400 123456` as well as `+447400123456`.
 */
export async function identifiersOf(
  prisma: Reader,
  keys: BuyerKeys,
  ownEmails: readonly string[],
): Promise<Identifiers> {
  const person = { firstName: true, lastName: true, phone: true, email: true } as const;
  const [orders, checkouts, issues] = await Promise.all([
    prisma.order.findMany({ where: keys.orders, select: person }),
    prisma.checkout.findMany({ where: keys.checkouts, select: person }),
    keys.reports === null
      ? []
      : prisma.issue.findMany({
          where: keys.reports,
          select: { reporterName: true, reporterPhone: true, reporterEmail: true },
        }),
  ]);

  const emails = new Set(ownEmails);
  const others = new Set<string>();
  const addPhone = (phone: string) => {
    for (const spelling of phone === '' ? [] : spellingsOf(phone)) {
      others.add(spelling);
    }
  };

  for (const { firstName, lastName, phone, email } of [...orders, ...checkouts]) {
    // The full name first, so "Ada Byron" is replaced once rather than as two separate words.
    others.add(`${firstName} ${lastName}`.trim());
    others.add(firstName);
    others.add(lastName);
    addPhone(phone);
    emails.add(email);
  }

  for (const { reporterName, reporterPhone, reporterEmail } of issues) {
    // A report keeps the name as one string, but its summary may use either half: "Ada lost a
    // coat". A lone initial is left, or every "a" in the report would go with it.
    others.add(reporterName);
    for (const part of reporterName.split(/\s+/u).filter((word) => word.length > 1)) {
      others.add(part);
    }
    addPhone(reporterPhone);
    emails.add(reporterEmail);
  }

  others.delete('');
  emails.delete('');

  return { emails: [...emails].sort(byLength), others: [...others].sort(byLength) };
}
