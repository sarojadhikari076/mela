import {
  DEFAULT_LANGUAGE,
  lookupContactOf,
  type AccountContact,
  type LookupContact,
  type RequestAccountContact,
  type VerifyAccountContact,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import { writeOutboxEvent } from '#core/outbox/outbox.js';
import { Clock } from '#core/time/clock.js';

import { LookupCodeVerifier, LookupContacts } from '../../ticketing/index.js';
import { BuyerContactsRepository } from '../infrastructure/buyer-contacts.repository.js';

export const ACCOUNT_CONTACT_REQUESTED_TOPIC = 'account_contact.requested';

/** Who is signed in, as Better Auth's session names them. */
export type AccountHolder = {
  id: string;
  email: string;
  emailVerified: boolean;
  /** The mobile it signs in with by a texted code, in E.164 (decision 1034). */
  phoneNumber?: string | null;
  phoneNumberVerified?: boolean | null;
};

/**
 * What the account signs in with, once proved: its address, unless that is a mobile account's
 * placeholder, which is never confirmed; and its mobile. They go only with the account.
 */
function signInContacts(holder: AccountHolder): AccountContact[] {
  return [
    ...(holder.emailVerified
      ? [{ id: null, kind: 'EMAIL' as const, value: holder.email, provedAt: null }]
      : []),
    ...(holder.phoneNumber && holder.phoneNumberVerified === true
      ? [{ id: null, kind: 'PHONE' as const, value: holder.phoneNumber, provedAt: null }]
      : []),
  ];
}

const sameContact = (a: Pick<AccountContact, 'kind' | 'value'>, b: typeof a) =>
  a.kind === b.kind && a.value === b.value;

/**
 * The contacts a buyer account reaches orders and family pages through (ADR 0012, decision 1033):
 * the address it signs in with, once proved, and each address or mobile it proved with a code. A
 * code goes only to a contact with something to open, as Find my tickets' does (decision 455).
 */
@Injectable()
export class AccountContacts {
  constructor(
    private readonly prisma: PrismaService,
    private readonly contacts: LookupContacts,
    private readonly codes: LookupCodeVerifier,
    private readonly repository: BuyerContactsRepository,
    private readonly clock: Clock,
  ) {}

  /** What it signs in with first, as that goes only with the account, then the rest as proved. */
  async list(holder: AccountHolder): Promise<AccountContact[]> {
    const signIn = signInContacts(holder);
    const proved = await this.repository.listFor(holder.id);

    return [
      ...signIn,
      ...proved
        .filter((contact) => !signIn.some((own) => sameContact(own, contact)))
        .map(({ id, kind, value, provedAt }) => ({
          id,
          kind,
          value,
          provedAt: provedAt.toISOString(),
        })),
    ];
  }

  /** Every contact the account reaches through, as Find my tickets reads one. */
  async reachable(holder: AccountHolder): Promise<LookupContact[]> {
    return (await this.list(holder)).map(({ kind, value }) =>
      kind === 'EMAIL' ? { email: value } : { phone: value },
    );
  }

  /** Answers the same for every contact, so nobody can test who has bought what. */
  async request(body: RequestAccountContact): Promise<void> {
    const contact = this.contacts.readReachable(lookupContactOf(body));
    const language = body.language ?? DEFAULT_LANGUAGE;

    await this.prisma.$transaction((transaction) =>
      writeOutboxEvent(transaction, ACCOUNT_CONTACT_REQUESTED_TOPIC, { ...contact, language }),
    );
  }

  /** The code proves the contact, which joins this account. */
  async verify(holder: AccountHolder, body: VerifyAccountContact): Promise<AccountContact[]> {
    const contact = this.contacts.read(lookupContactOf(body));

    await this.codes.spend(contact, body.code, 'account');
    await this.repository.prove(holder.id, contact, this.clock.now());

    return this.list(holder);
  }

  remove(holder: AccountHolder, id: string): Promise<boolean> {
    return this.repository.remove(holder.id, id);
  }
}
