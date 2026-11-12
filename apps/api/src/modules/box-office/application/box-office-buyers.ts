import type { BoxOfficeSaleInput } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { toTextableNumber } from '#core/sms/phone-numbers.js';
import { PhoneNotTextableError, SmsUnavailableError } from '#core/sms/sms-errors.js';
import { SmsSender } from '#core/sms/sms-sender.js';

/** The buyer as the order keeps them, and the number their tickets are texted to, if any. */
export type DoorBuyer = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  /** E.164, or null when nothing is texted. */
  textedTo: string | null;
};

/**
 * Who bought at the box office, all of it optional: a queue at the gate can't wait for a form. A
 * phone is for texting the tickets, so it must be a mobile Mela texts, as at checkout (decision
 * 454); on a free sale it is kept but not texted, because SMS is paid for with an order (453).
 */
@Injectable()
export class BoxOfficeBuyers {
  constructor(private readonly sms: SmsSender) {}

  read(
    { firstName, lastName, email, phone, phoneCountry }: BoxOfficeSaleInput['buyer'],
    payableMinor: number,
  ): DoorBuyer {
    if (phone === '') {
      return { firstName, lastName, email, phone, textedTo: null };
    }

    const textable = phoneCountry ? toTextableNumber(phone, phoneCountry) : null;

    if (textable === null) {
      throw new PhoneNotTextableError();
    }

    if (!this.sms.canText(textable)) {
      throw new SmsUnavailableError();
    }

    return {
      firstName,
      lastName,
      email,
      phone: textable,
      textedTo: payableMinor > 0 ? textable : null,
    };
  }
}
