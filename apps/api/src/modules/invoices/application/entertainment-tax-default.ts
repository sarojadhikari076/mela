import { Injectable } from '@nestjs/common';

import { PlatformSettings } from '../../platform-settings/index.js';

/** The rate a report starts from (decision 469), so a test can bind its own. */
export abstract class EntertainmentTaxDefault {
  abstract rateBp(): Promise<number>;
}

/** Mela's platform setting `tax.entertainmentRateBp` (decision 490), 5% until staff change it. */
@Injectable()
export class SettingsEntertainmentTax extends EntertainmentTaxDefault {
  constructor(private readonly settings: PlatformSettings) {
    super();
  }

  rateBp(): Promise<number> {
    return this.settings.get('tax.entertainmentRateBp');
  }
}
