import { SAAIT_KIND_OF, type SaaitFinder, type SaaitFinderQuery } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { SaaitDates } from '../../platform-settings/index.js';

/**
 * The saait days for a kind of function (doc 24): a wedding's and an engagement's from the
 * patro's marriage list, a bratabandha's and a pasni's from their own. A kind the patro lists no
 * days for has none, and is known to have none.
 */
@Injectable()
export class SaaitFinderService {
  constructor(private readonly saait: SaaitDates) {}

  async find({ kind, from, to }: SaaitFinderQuery): Promise<SaaitFinder> {
    const saaitKind = SAAIT_KIND_OF[kind];

    if (saaitKind === null) {
      return { known: true, dates: [] };
    }

    const { known, days } = await this.saait.between(from, to);

    return {
      known,
      dates: [...days]
        .filter(([, kinds]) => kinds.includes(saaitKind))
        .map(([date]) => date)
        .toSorted(),
    };
  }
}
