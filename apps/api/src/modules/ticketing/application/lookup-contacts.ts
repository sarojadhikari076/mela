import type { LookupContact, LookupContactInput } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { toTextableNumber } from '#core/sms/phone-numbers.js';
import { PhoneNotTextableError, SmsUnavailableError } from '#core/sms/sms-errors.js';
import { SmsSender } from '#core/sms/sms-sender.js';

/**
 * What a Find-my-tickets or My-data request names, read as the database holds it: an address, or
 * a mobile in a country Mela texts, as E.164 (decision 455). One place, so both pages, and both
 * halves of each, read a number exactly as checkout stored it.
 */
@Injectable()
export class LookupContacts {
  constructor(private readonly sms: SmsSender) {}

  read(input: LookupContactInput): LookupContact {
    if ('email' in input) {
      return { email: input.email };
    }

    const phone = toTextableNumber(input.phone, input.country);

    if (phone === null) {
      throw new PhoneNotTextableError();
    }

    return { phone };
  }

  /**
   * For asking for a code. A number no gateway here texts is told so now, rather than left
   * waiting for a code that never comes. It is the server's state, not the buyer's, so it says
   * nothing about whether the number has orders.
   */
  readReachable(input: LookupContactInput): LookupContact {
    const contact = this.read(input);

    if ('phone' in contact && !this.sms.canText(contact.phone)) {
      throw new SmsUnavailableError();
    }

    return contact;
  }
}
