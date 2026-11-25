import { contactSchema, familyGuestsSchema, occasionSchema, problemSchema } from '@mela/contracts';

import type { AccountMobiles } from './account-mobiles.js';
import type { Account } from './accounts.js';

type NewContact = { name: string; invited?: number; phone?: string; tags?: string[] };

/**
 * An account's contacts and a function's guest list, as Mine uses them (decision 1126): adding a
 * contact, starting a function by the account's mobile, reading its guests and inviting from
 * contacts. Methods are arrows, so a test can take them out of the desk.
 */
export class ContactDesk {
  constructor(private readonly mobiles: AccountMobiles) {}

  codeOf = (body: unknown) => problemSchema.parse(body).code;

  addContact = async (
    account: Account,
    { name, invited = 4, phone = '', tags = [] }: NewContact,
  ) => {
    const response = await this.mobiles
      .as(account)
      .send('post', '/contacts', { name, invited, phone, country: 'NP', tags })
      .expect(201);

    return contactSchema.parse(response.body);
  };

  /** A function the account hosts by its mobile, started with its session. */
  startFunction = async (account: Account): Promise<string> => {
    const response = await this.mobiles
      .as(account)
      .send('post', '/occasions', { kind: 'BRATABANDHA', setting: 'UNDECIDED' })
      .expect(201);

    return occasionSchema.parse(response.body).id;
  };

  guestsOf = async (account: Account, occasionId: string) =>
    familyGuestsSchema.parse(
      (await this.mobiles.as(account).get(`/occasions/${occasionId}/guests`).expect(200)).body,
    );

  invite = (account: Account, occasionId: string, contactIds: string[]) =>
    this.mobiles
      .as(account)
      .send('post', `/occasions/${occasionId}/households/from-contacts`, { contactIds });
}
