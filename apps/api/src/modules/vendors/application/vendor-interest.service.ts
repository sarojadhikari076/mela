import {
  DEFAULT_LANGUAGE,
  type CreateVendorInterest,
  type VendorInterestReceipt,
} from '@mela/contracts';
import { Injectable, Logger } from '@nestjs/common';

import { toTextableNumber } from '#core/sms/phone-numbers.js';
import { PhoneNotTextableError } from '#core/sms/sms-errors.js';

import { VendorInterestRepository } from '../infrastructure/vendor-interest.repository.js';

const RECEIVED: VendorInterestReceipt = { received: true };

/**
 * The vendor waitlist (decision 1104): who asked to hear when Mela opens to vendors, and what they
 * offer where. The number is kept as Mela stores a mobile, read as Nepali unless typed with `+`,
 * so the vendor Phase K's K2 texts about its page is the one who asked.
 */
@Injectable()
export class VendorInterestService {
  private readonly logger = new Logger(VendorInterestService.name);

  constructor(private readonly interest: VendorInterestRepository) {}

  async join(input: CreateVendorInterest): Promise<VendorInterestReceipt> {
    // A filled trap field is a bot. It's told the same as a person, and nothing is saved.
    if (input.website !== '') {
      this.logger.warn('Dropped a vendor sign-up with the hidden field filled');

      return RECEIVED;
    }

    const phone = toTextableNumber(input.phone, 'NP');

    if (phone === null) {
      throw new PhoneNotTextableError();
    }

    await this.interest.save({
      name: input.name,
      business: input.business,
      phone,
      email: input.email,
      categories: input.categories,
      area: input.area,
      town: input.area === 'ELSEWHERE' ? input.town : '',
      link: input.link,
      note: input.note,
      source: input.source,
      language: input.language ?? DEFAULT_LANGUAGE,
    });

    return RECEIVED;
  }
}
