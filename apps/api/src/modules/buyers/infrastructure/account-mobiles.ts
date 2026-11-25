import { phoneOfStandIn } from '@mela/contracts';
import { Global, Injectable, Module } from '@nestjs/common';

import {
  AccountMobiles,
  type ProvedMobile,
  type SessionHolder,
} from '#core/family-proof/family-callers.js';

import { TicketingModule } from '../../ticketing/index.js';
import { AccountContacts } from '../application/account-contacts.js';

import { BuyerContactsRepository } from './buyer-contacts.repository.js';

/**
 * The mobiles an account reaches a family's functions through (ADR 0014, decision 1124): the ones
 * it proved, as it reaches orders by them (ADR 0012, decisions 1033 and 1059), each with when it
 * was proved, which the sagun book asks of a proof (decision 955). The mobile an account made by a
 * texted code signs in with was proved when this session was made, since a code is its only way
 * in; one an account with an address signs in with has no such date.
 */
@Injectable()
class ProvedAccountMobiles extends AccountMobiles {
  constructor(private readonly contacts: AccountContacts) {
    super();
  }

  async of(holder: SessionHolder, signedInAt: Date): Promise<ProvedMobile[]> {
    const signsInByCode = phoneOfStandIn(holder.email);

    return (await this.contacts.reaching(holder)).flatMap(({ contact, provedAt }) =>
      'phone' in contact
        ? [
            {
              phone: contact.phone,
              provedAt: provedAt ?? (contact.phone === signsInByCode ? signedInAt : null),
            },
          ]
        : [],
    );
  }
}

/**
 * Hands the adapter to core's `FamilyCallers` through Nest's global scope, as `bookings` hands
 * `venues` its standing bookings: `occasions` and `hosts` can't import this module, which imports
 * theirs.
 */
@Global()
@Module({
  imports: [TicketingModule],
  providers: [
    AccountContacts,
    BuyerContactsRepository,
    { provide: AccountMobiles, useClass: ProvedAccountMobiles },
  ],
  exports: [AccountMobiles],
})
export class AccountMobilesModule {}
