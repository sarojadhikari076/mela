import type { Prisma } from '@mela/db';

import { scrubText } from '../domain/erasure.js';

import type { ErasureWrite, ScrubTerm } from './erasure-write.js';

/**
 * A complaint to Mela is Mela's record that one was made and answered, which the regulator can
 * ask for, so like a report it stays without the person (decision 592): their name, address and
 * number go, and they are scrubbed from what they wrote and from what staff wrote back.
 */
export async function eraseComplaints(
  transaction: Prisma.TransactionClient,
  where: Prisma.ComplaintWhereInput | null,
  { pseudonym, terms }: ErasureWrite,
): Promise<void> {
  if (where === null) {
    return;
  }

  const complaints = await transaction.complaint.findMany({
    where,
    select: { id: true, name: true, message: true, replies: { select: { id: true, body: true } } },
  });

  for (const { id, name, message, replies } of complaints) {
    // The name on the form may be one no order of theirs carries.
    const named: ScrubTerm[] = [[name, pseudonym.name], ...terms];

    await transaction.complaint.update({
      where: { id },
      data: {
        name: pseudonym.name,
        email: pseudonym.email,
        phone: '',
        message: scrubText(message, named),
      },
    });

    for (const reply of replies) {
      const body = scrubText(reply.body, named);

      if (body !== reply.body) {
        await transaction.complaintReply.update({ where: { id: reply.id }, data: { body } });
      }
    }
  }
}
