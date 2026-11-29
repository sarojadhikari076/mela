import {
  MAX_HOUSEHOLDS,
  type InviteContacts,
  type InvitedContacts,
  type KeptContacts,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { OccasionContext } from '#core/occasion-scope/occasion-context.js';
import { OccasionPrismaService } from '#core/occasion-scope/occasion-prisma.service.js';

import { ContactBook, ContactsNeedAnAccountError } from '../../contacts/index.js';
import { HouseholdLimitError } from '../domain/guest-errors.js';
import { HouseholdsRepository } from '../infrastructure/households.repository.js';

import type { GuestFunction } from './guest-function.js';

/**
 * A guest list and the caller's own contacts (ADR 0014, decision 1126): picked contacts invited as
 * households, each once, copying their name, count, mobile and address (ADR 0015), and a function's
 * households kept as contacts. A co-host uses their own contacts, never the host's. A family proof, from a Mela build
 * in the field, has no account and so no contacts.
 */
@Injectable()
export class GuestContacts {
  constructor(
    private readonly context: OccasionContext,
    private readonly book: ContactBook,
    private readonly households: HouseholdsRepository,
    private readonly prisma: OccasionPrismaService,
  ) {}

  async invite(
    guestFunction: GuestFunction,
    { contactIds }: InviteContacts,
  ): Promise<InvitedContacts> {
    const picked = await this.book.picked(this.account(), contactIds);

    return this.prisma.client.$transaction(async (transaction) => {
      await this.households.lock(transaction, guestFunction.id);

      const already = await this.households.invitedContacts(transaction);
      const fresh = picked.filter(({ id }) => !already.has(id));

      if ((await this.households.countLive(transaction)) + fresh.length > MAX_HOUSEHOLDS) {
        throw new HouseholdLimitError();
      }

      for (const { id, name, invited, phone, email } of fresh) {
        await this.households.add(
          transaction,
          guestFunction.bookingId,
          { name, invited, phone, email },
          id,
        );
      }

      return { invited: fresh.length, alreadyInvited: picked.length - fresh.length };
    });
  }

  /** Each live household as one of the caller's contacts, made once; those made now are counted. */
  async keep(): Promise<KeptContacts> {
    const households = await this.households.live();
    const { ids, created } = await this.book.keep(
      this.account(),
      households.map(({ name, invited, phone, email }) => ({ name, invited, phone, email })),
    );

    await Promise.all(
      households.map(({ id }, index) => {
        const contactId = ids[index];

        return contactId ? this.households.linkContact(id, contactId) : Promise.resolve();
      }),
    );

    return { kept: created, alreadyKept: households.length - created };
  }

  private account(): string {
    const { accountId } = this.context;

    if (accountId === null) {
      throw new ContactsNeedAnAccountError();
    }

    return accountId;
  }
}
