import {
  contactInputSchema,
  MAX_CONTACTS,
  type Contact,
  type ContactDetail,
  type ContactInput,
  type ContactList,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { AccountMobiles, type SessionHolder } from '#core/family-proof/family-callers.js';
import { PhoneNotTextableError } from '#core/sms/sms-errors.js';

import { LookupContacts } from '../../ticketing/index.js';
import { ContactLimitError, ContactNotFoundError } from '../domain/contact-errors.js';
import {
  ContactsRepository,
  type ContactFields,
  type ContactRow,
} from '../infrastructure/contacts.repository.js';

import { ContactHistory } from './contact-history.js';

/** A row as the account reads it. */
const toContact = ({ id, name, invited, phone, tags }: ContactRow): Contact => ({
  id,
  name,
  invited,
  phone,
  tags,
});

/** Every tag the account uses, each once whatever its case, in its own order of words. */
function tagsOf(rows: readonly ContactRow[]): string[] {
  const byWord = new Map<string, string>();

  for (const tag of rows.flatMap(({ tags }) => tags)) {
    if (!byWord.has(tag.toLocaleLowerCase())) {
      byWord.set(tag.toLocaleLowerCase(), tag);
    }
  }

  return [...byWord.values()].toSorted((a, b) => a.localeCompare(b));
}

/**
 * An account's own address book (ADR 0014, decision 1126): its contacts, their tags, and what
 * each was invited to. Every call is the signed-in account's, by its own id.
 */
@Injectable()
export class ContactsService {
  constructor(
    private readonly contacts: ContactsRepository,
    private readonly lookup: LookupContacts,
    private readonly history: ContactHistory,
    private readonly mobiles: AccountMobiles,
  ) {}

  async list(userId: string): Promise<ContactList> {
    const rows = await this.contacts.list(userId);

    return { contacts: rows.map(toContact), tags: tagsOf(rows) };
  }

  /** The contact, and the functions it was invited to that the account's mobiles are still on. */
  async read(holder: SessionHolder, signedInAt: Date, id: string): Promise<ContactDetail> {
    const row = await this.contacts.one(holder.id, id);

    if (!row) {
      throw new ContactNotFoundError();
    }

    const phones = (await this.mobiles.of(holder, signedInAt)).map(({ phone }) => phone);

    return { contact: toContact(row), invitations: await this.history.of(row.id, phones) };
  }

  async add(userId: string, input: ContactInput): Promise<Contact> {
    const fields = this.fieldsOf(input);
    const row = await this.contacts.inTransaction(async (transaction) => {
      await this.contacts.lock(transaction, userId);

      if ((await this.contacts.count(transaction, userId)) >= MAX_CONTACTS) {
        throw new ContactLimitError();
      }

      return this.contacts.create(transaction, userId, fields);
    });

    return toContact(row);
  }

  async change(userId: string, id: string, input: ContactInput): Promise<Contact> {
    const row = await this.contacts.change(userId, id, this.fieldsOf(input));

    if (!row) {
      throw new ContactNotFoundError();
    }

    return toContact(row);
  }

  async remove(userId: string, id: string): Promise<void> {
    if (!(await this.contacts.remove(userId, id))) {
      throw new ContactNotFoundError();
    }
  }

  /** A mobile, if one is given, read as a household's is: one Mela can text, as E.164. */
  private fieldsOf(input: ContactInput): ContactFields {
    const { name, invited, phone, country, tags } = contactInputSchema.parse(input);

    if (phone === '') {
      return { name, invited, phone: null, tags };
    }

    const contact = this.lookup.read({ phone, country });

    if (!('phone' in contact)) {
      throw new PhoneNotTextableError();
    }

    return { name, invited, phone: contact.phone, tags };
  }
}
