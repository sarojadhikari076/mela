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
export type AccountHolder = { id: string; email: string; emailVerified: boolean };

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

  /** The sign-in address first, as it goes only with the account, then the rest as proved. */
  async list(holder: AccountHolder): Promise<AccountContact[]> {
    const proved = await this.repository.listFor(holder.id);
    const signIn: AccountContact[] = holder.emailVerified
      ? [{ id: null, kind: 'EMAIL', value: holder.email, provedAt: null }]
      : [];

    return [
      ...signIn,
      ...proved
        .filter(({ kind, value }) => !(kind === 'EMAIL' && value === holder.email))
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
    const proved = await this.repository.listFor(holder.id);
    const emails = new Set([
      ...(holder.emailVerified ? [holder.email] : []),
      ...proved.filter(({ kind }) => kind === 'EMAIL').map(({ value }) => value),
    ]);

    return [
      ...[...emails].map((email) => ({ email })),
      ...proved.filter(({ kind }) => kind === 'PHONE').map(({ value }) => ({ phone: value })),
    ];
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
