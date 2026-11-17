import type { HallInput, HallView, ShiftInput, ShiftView, VenueSetup } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import type { TenantTransaction } from '#core/tenancy/tenant-prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { OrganizationsService } from '../../organizations/index.js';
import {
  combinationProblem,
  isPartOfAnother,
  type CombinationProblem,
} from '../domain/hall-combination.js';
import {
  HallInCombinationError,
  HallIsAPartError,
  HallPartCombinedError,
  HallPartIsItselfError,
  HallPartNotFoundError,
  RentShiftNotFoundError,
} from '../domain/venue-errors.js';
import { HallsRepository } from '../infrastructure/halls.repository.js';
import { PriceCardRepository } from '../infrastructure/price-card.repository.js';

import { VenueChanges } from './venue-changes.js';

const COMBINATION_ERRORS: Record<CombinationProblem, () => Error> = {
  PART_IS_ITSELF: () => new HallPartIsItselfError(),
  PART_NOT_FOUND: () => new HallPartNotFoundError(),
  PART_IS_COMBINED: () => new HallPartCombinedError(),
  HALL_IS_A_PART: () => new HallIsAPartError(),
};

/**
 * A venue's halls and shifts, and its whole setup in one read for the venue page (doc 22, P1b).
 * Each hall change is checked against the venue's other halls under its lock, so the rules in
 * `hall-combination.ts` hold even when two people save at once.
 */
@Injectable()
export class VenueService {
  constructor(
    private readonly halls: HallsRepository,
    private readonly prices: PriceCardRepository,
    private readonly organizations: OrganizationsService,
    private readonly changes: VenueChanges,
    private readonly clock: Clock,
  ) {}

  /** In the organisation's own currency: the venue is the merchant (decision 663). */
  async setup(): Promise<VenueSetup> {
    const [organization, halls, shifts, packages, addOns, peakPrices, terms] = await Promise.all([
      this.organizations.current(),
      this.halls.halls(),
      this.halls.shifts(),
      this.prices.packages(),
      this.prices.addOns(),
      this.prices.peakPrices(),
      this.prices.terms(),
    ]);

    return { currency: organization.currency, halls, shifts, packages, addOns, peakPrices, terms };
  }

  createHall(input: HallInput): Promise<HallView> {
    return this.changes.run('hall', 'added', async (transaction) => {
      await this.check(transaction, null, input);

      return this.halls.createHall(transaction, input);
    });
  }

  updateHall(id: string, input: HallInput): Promise<HallView> {
    return this.changes.run('hall', 'changed', async (transaction) => {
      await this.check(transaction, id, input);

      return this.halls.updateHall(transaction, id, input);
    });
  }

  /** Archived, not deleted: bookings will name it. Never while a combined hall stands on it. */
  removeHall(id: string): Promise<void> {
    return this.changes.remove('hall', id, async (transaction) => {
      await this.halls.lock(transaction);

      if (isPartOfAnother(id, await this.halls.hallParts(transaction))) {
        throw new HallInCombinationError();
      }

      return this.halls.archiveHall(transaction, id, this.clock.now());
    });
  }

  createShift(input: ShiftInput): Promise<ShiftView> {
    return this.changes.run('shift', 'added', async (transaction) => {
      await this.halls.lock(transaction);

      return this.halls.createShift(transaction, input);
    });
  }

  updateShift(id: string, input: ShiftInput): Promise<ShiftView> {
    return this.changes.run('shift', 'changed', async (transaction) => {
      await this.halls.lock(transaction);

      return this.halls.updateShift(transaction, id, input);
    });
  }

  removeShift(id: string): Promise<void> {
    return this.changes.remove('shift', id, async (transaction) => {
      await this.halls.lock(transaction);

      return this.halls.archiveShift(transaction, id, this.clock.now());
    });
  }

  /** Under the venue's lock: the parts against the halls in use, and each rent against a shift. */
  private async check(
    transaction: TenantTransaction,
    hallId: string | null,
    { partIds, rents }: HallInput,
  ): Promise<void> {
    await this.halls.lock(transaction);

    const problem = combinationProblem(hallId, partIds, await this.halls.hallParts(transaction));

    if (problem) {
      throw COMBINATION_ERRORS[problem]();
    }

    const shifts = new Set(await this.halls.shiftIds(transaction));

    if (rents.some(({ shiftId }) => !shifts.has(shiftId))) {
      throw new RentShiftNotFoundError();
    }
  }
}
