import type { LookupContact } from '@mela/contracts';
import { Global, Injectable, Module } from '@nestjs/common';

import { GuestAccounts, type InvitationForAccounts } from '../../hosts/index.js';
import { IdentityModule, PersonalPreferences } from '../../identity/index.js';
import { PushModule, Pushes } from '../../notifications/index.js';
import { buyerPushWords, melaPaths } from '../application/buyer-push-plans.js';

import { AccountsReaching, contactKey } from './accounts-reaching.js';

/**
 * The accounts a household's mobile or address reaches (ADR 0015), as Mela's other pushes find
 * them (decision 1050): each is pushed the invitation in its own language, opening it in Mela by
 * the household's own key, unless it switched invitations off. Reached is reached either way: the
 * invitation is in the account's Invitations, which is why one switched off still counts.
 */
@Injectable()
export class InvitedAccounts extends GuestAccounts {
  constructor(
    private readonly reaching: AccountsReaching,
    private readonly preferences: PersonalPreferences,
    private readonly pushes: Pushes,
  ) {
    super();
  }

  async invite(
    contacts: readonly LookupContact[],
    { householdId, token, functionName }: InvitationForAccounts,
  ): Promise<boolean> {
    const reached = await this.reaching.byContact(contacts);
    const userIds = [
      ...new Set(contacts.flatMap((contact) => reached.get(contactKey(contact)) ?? [])),
    ];

    if (userIds.length === 0) {
      return false;
    }

    const off = await this.preferences.pushSwitchedOff(userIds, 'INVITATION');
    const opens = { path: melaPaths.invitation(householdId, token) };

    await this.pushes.sendEach({
      app: 'mobile',
      words: (language) =>
        buyerPushWords({ kind: 'INVITATION' }, { function: functionName }, language),
      recipients: userIds.filter((userId) => !off.has(userId)).map((userId) => ({ userId, opens })),
    });

    return true;
  }

  async reached(contacts: readonly LookupContact[]): Promise<ReadonlySet<string>> {
    const reached = await this.reaching.byContact(contacts);

    return new Set(
      contacts
        .filter((contact) => reached.has(contactKey(contact)))
        .map((contact) => ('email' in contact ? contact.email : contact.phone)),
    );
  }
}

/**
 * Hands the adapter to `hosts` through Nest's global scope, as `AccountMobilesModule` hands core
 * its port: `hosts` can't import this module, which imports it. The API counts what "Send
 * invitations" can reach with it, and the worker delivers by it.
 */
@Global()
@Module({
  imports: [IdentityModule, PushModule],
  providers: [AccountsReaching, { provide: GuestAccounts, useClass: InvitedAccounts }],
  exports: [GuestAccounts],
})
export class GuestAccountsModule {}
