import {
  MAX_CEREMONIES,
  ceremonyInputSchema,
  isUuid,
  type Ceremony,
  type CeremonyInput,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import {
  CeremonyLimitError,
  CeremonyNotFoundError,
  OccasionNotPlanningError,
} from '../domain/occasion-errors.js';
import { toCeremony } from '../infrastructure/occasion-rows.js';
import { OccasionsRepository } from '../infrastructure/occasions.repository.js';

/** A function's ceremonies (doc 24): the kind's suggestions, each the family's to change. */
@Injectable()
export class CeremoniesService {
  constructor(private readonly occasions: OccasionsRepository) {}

  async add(input: CeremonyInput): Promise<Ceremony> {
    await this.assertPlanning();

    if ((await this.occasions.ceremonyCount()) >= MAX_CEREMONIES) {
      throw new CeremonyLimitError();
    }

    return toCeremony(await this.occasions.addCeremony(ceremonyInputSchema.parse(input)));
  }

  async change(ceremonyId: string, input: CeremonyInput): Promise<Ceremony> {
    await this.assertPlanning();
    await this.find(ceremonyId);

    return toCeremony(
      await this.occasions.changeCeremony(ceremonyId, ceremonyInputSchema.parse(input)),
    );
  }

  async remove(ceremonyId: string): Promise<void> {
    await this.assertPlanning();
    await this.find(ceremonyId);
    await this.occasions.removeCeremony(ceremonyId);
  }

  /** Another function's ceremony is one this function doesn't have. */
  private async find(ceremonyId: string) {
    const ceremony = isUuid(ceremonyId) ? await this.occasions.findCeremony(ceremonyId) : null;

    if (!ceremony) {
      throw new CeremonyNotFoundError();
    }

    return ceremony;
  }

  private async assertPlanning(): Promise<void> {
    const { occasion } = await this.occasions.current();

    if (occasion.status !== 'PLANNING') {
      throw new OccasionNotPlanningError();
    }
  }
}
