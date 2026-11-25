import { MAX_CONTACTS } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { ContactLimitError, ContactNotFoundError } from '../domain/contact-errors.js';
import {
  ContactsRepository,
  type ContactFields,
  type ContactRow,
} from '../infrastructure/contacts.repository.js';

/** A household as it is kept: its name, how many it invites, and its mobile or none. */
export type KeptHousehold = Omit<ContactFields, 'tags'>;

/** The same household by its name, whatever its case and spacing, and its mobile. */
const keyOf = ({ name, phone }: KeptHousehold) =>
  `${name.trim().replace(/\s+/g, ' ').toLocaleLowerCase()}|${phone ?? ''}`;

/**
 * What a function's guest list asks of an account's contacts (decision 1126), for `hosts`: the
 * account's own among those picked, and a past function's households kept as contacts.
 */
@Injectable()
export class ContactBook {
  constructor(private readonly contacts: ContactsRepository) {}

  /** Every one picked, each the account's own, or a 404 as for one that doesn't exist. */
  async picked(userId: string, ids: readonly string[]): Promise<ContactRow[]> {
    const unique = [...new Set(ids)];
    const rows = await this.contacts.owned(userId, unique);

    if (rows.length !== unique.length) {
      throw new ContactNotFoundError();
    }

    const byId = new Map(rows.map((row) => [row.id, row]));

    return unique.flatMap((id) => byId.get(id) ?? []);
  }

  /**
   * Each household as a contact: one the account already keeps by the same name and mobile, or a
   * new one. Returns each household's contact id, in order, and how many were new.
   */
  async keep(
    userId: string,
    households: readonly KeptHousehold[],
  ): Promise<{ ids: string[]; created: number }> {
    return this.contacts.inTransaction(async (transaction) => {
      await this.contacts.lock(transaction, userId);

      const existing = new Map(
        (await this.contacts.list(userId, transaction)).map((row) => [keyOf(row), row.id]),
      );
      const fresh = new Map<string, KeptHousehold>();

      for (const household of households) {
        if (!existing.has(keyOf(household))) {
          fresh.set(keyOf(household), household);
        }
      }

      if (existing.size + fresh.size > MAX_CONTACTS) {
        throw new ContactLimitError();
      }

      const created = await this.contacts.createMany(
        transaction,
        userId,
        [...fresh.values()].map((household) => ({ ...household, tags: [] })),
      );

      for (const row of created) {
        existing.set(keyOf(row), row.id);
      }

      return {
        ids: households.map((household) => existing.get(keyOf(household)) ?? ''),
        created: created.length,
      };
    });
  }
}
