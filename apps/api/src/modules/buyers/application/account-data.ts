import {
  DEFAULT_LANGUAGE,
  type AccountDataExport,
  type AccountDeletion,
  type DeleteAccount,
  type LookupContact,
  type RequestAccountDeletion,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import { writeOutboxEvent } from '#core/outbox/outbox.js';

import { BuyerDataService, ErasureService } from '../../privacy/index.js';
import { LookupCodeVerifier } from '../../ticketing/index.js';
import { AccountNotProvedError } from '../domain/account-errors.js';

import { AccountContacts, type AccountHolder } from './account-contacts.js';

export const ACCOUNT_DELETION_REQUESTED_TOPIC = 'account_deletion.requested';

/**
 * Where the code that closes an account goes: the address it signs in with once proved, else its
 * mobile. Never a contact it only added, which may have been proved on a phone it has since lost.
 */
function signInContactOf(holder: AccountHolder): LookupContact {
  if (holder.emailVerified) {
    return { email: holder.email };
  }

  if (holder.phoneNumber && holder.phoneNumberVerified === true) {
    return { phone: holder.phoneNumber };
  }

  throw new AccountNotProvedError();
}

/**
 * A buyer account's rights over its own data (doc 09; decision 1048), in the app and on the
 * storefront alike: a copy of everything its contacts reach, and closing it, which erases what
 * they reach through My data's own erasure (decision 319) and deletes the account.
 */
@Injectable()
export class AccountData {
  constructor(
    private readonly prisma: PrismaService,
    private readonly contacts: AccountContacts,
    private readonly codes: LookupCodeVerifier,
    private readonly buyerData: BuyerDataService,
    private readonly erasure: ErasureService,
  ) {}

  /** No code: the session proves every contact, as it does to reach their orders. */
  async exportFor(holder: AccountHolder): Promise<AccountDataExport> {
    return this.buyerData.exportForAccount(holder.id, await this.contacts.reachable(holder));
  }

  /** The worker sends it, so the answer is the same whether or not anything goes. */
  async requestDeletion(holder: AccountHolder, body: RequestAccountDeletion): Promise<void> {
    // A team's account is closed from Mela Business, so it's never sent a code that can't work.
    await this.erasure.assertAccountMayClose(holder.id);

    const contact = signInContactOf(holder);
    const language = body.language ?? DEFAULT_LANGUAGE;

    await this.prisma.$transaction((transaction) =>
      writeOutboxEvent(transaction, ACCOUNT_DELETION_REQUESTED_TOPIC, { ...contact, language }),
    );
  }

  /** Irreversible, so the code is one asked for this and nothing else (`deletion`). */
  async delete(holder: AccountHolder, { code }: DeleteAccount): Promise<AccountDeletion> {
    // Before the code is spent, so a refusal leaves it for whoever can still use it.
    await this.erasure.assertAccountMayClose(holder.id);
    await this.codes.spend(signInContactOf(holder), code, 'deletion');

    return this.erasure.eraseAccount(holder.id, await this.contacts.reachable(holder));
  }
}
