import type { InvitationChannel, LookupContact } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { invitationChannel } from '../domain/invitation-channel.js';
import type { HouseholdRow } from '../infrastructure/households.repository.js';

import { GuestAccounts } from './guest-accounts.js';
import type { GuestFunction } from './guest-function.js';

/** A household's mobile and address, as an account proves them. */
export const contactsOf = ({
  phone,
  email,
}: Pick<HouseholdRow, 'phone' | 'email'>): LookupContact[] => [
  ...(phone === null ? [] : [{ phone }]),
  ...(email === null ? [] : [{ email }]),
];

/**
 * How Mela would send each household its invitation now (decision 1133), by the worker's own rule
 * (`invitationChannel`), in one read of which mobiles and addresses an account proved: what the
 * guest list shows as reachable and what "Send invitations" queues, so neither promises a send the
 * worker can't make.
 */
@Injectable()
export class HouseholdReach {
  constructor(private readonly accounts: GuestAccounts) {}

  async channels(
    households: readonly HouseholdRow[],
    { bookingId }: Pick<GuestFunction, 'bookingId'>,
  ): Promise<Map<string, InvitationChannel | null>> {
    const reached =
      households.length === 0
        ? new Set<string>()
        : await this.accounts.reached(households.flatMap(contactsOf));
    // Mela texts a household only on a palace's plan (decision 738).
    const texts = bookingId !== null;

    return new Map(
      households.map((household) => [
        household.id,
        invitationChannel(household, {
          reachesAnAccount: contactsOf(household).some((contact) =>
            reached.has('phone' in contact ? contact.phone : contact.email),
          ),
          texts,
        }),
      ]),
    );
  }
}
