import { DEFAULT_ENTERTAINMENT_TAX_BP } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

/**
 * The rate a report starts from (decision 469). One binding today, the contracts' default;
 * stream B's platform setting `tax.entertainmentRateBp` takes its place when the streams meet.
 */
export abstract class EntertainmentTaxDefault {
  abstract rateBp(): Promise<number>;
}

@Injectable()
export class FixedEntertainmentTax extends EntertainmentTaxDefault {
  rateBp(): Promise<number> {
    return Promise.resolve(DEFAULT_ENTERTAINMENT_TAX_BP);
  }
}
