import {
  storefrontPath,
  type CreateOccasion,
  type InviteLink,
  type Occasion,
  type OccasionList,
  type OccasionSummary,
  type Place,
  type UpdateOccasion,
  createOccasionSchema,
  occasionCan,
} from '@mela/contracts';
import { dateInNepal } from '@mela/i18n';
import { Injectable } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';
import { OccasionContext } from '#core/occasion-scope/occasion-context.js';
import { OccasionNotAllowedError } from '#core/occasion-scope/occasion-errors.js';
import { Clock } from '#core/time/clock.js';

import { PlaceNotFoundError, PlacesRepository } from '../../places/index.js';
import { movedCeremonies, templatedCeremonies } from '../domain/ceremony-dates.js';
import { newInviteCode } from '../domain/invite-code.js';
import {
  AccountMobileNeededError,
  OccasionDatePassedError,
  OccasionDayIsVenuesError,
  OccasionNotPlanningError,
  OccasionPlaceRequiredError,
} from '../domain/occasion-errors.js';
import { missingTemplateTasks } from '../domain/plan-order.js';
import {
  dayOf,
  toCeremony,
  toOccasionSummary,
  type MemberAccess,
  type OccasionRow,
} from '../infrastructure/occasion-rows.js';
import {
  OccasionsRepository,
  type StartedOccasion,
} from '../infrastructure/occasions.repository.js';

/** Planning first, soonest first, then those with no day yet; cancelled and done after, newest first. */
function byWhatComesNext(a: OccasionSummary, b: OccasionSummary): number {
  const rank = (occasion: OccasionSummary) =>
    occasion.status !== 'PLANNING' ? 2 : occasion.date === null ? 1 : 0;
  const [left, right] = [rank(a), rank(b)];

  if (left !== right) {
    return left - right;
  }

  const order = (a.date ?? '').localeCompare(b.date ?? '');

  return left === 2 ? -order : order;
}

/**
 * A family's functions (doc 24, ADR 0013): starting one with its kind's ceremonies, the list a
 * proved number reaches, and changing one. Who the caller is on a function, `OccasionGuard` has
 * already decided; what a function's day and place may be, this decides.
 */
@Injectable()
export class OccasionsService {
  constructor(
    private readonly occasions: OccasionsRepository,
    private readonly places: PlacesRepository,
    private readonly context: OccasionContext,
    private readonly env: EnvService,
    private readonly clock: Clock,
  ) {}

  async start(input: CreateOccasion): Promise<Occasion> {
    const values = createOccasionSchema.parse(input);

    // The host is a member by mobile: an account starts one only once it has proved one (1124).
    if (this.context.phones.length === 0) {
      throw new AccountMobileNeededError();
    }

    this.assertNotPast(values.date);
    await this.assertPlace(values.place);

    const started = await this.occasions.start(
      this.context.phone,
      values,
      templatedCeremonies(values.kind, values.date),
      missingTemplateTasks(values.kind, new Set()),
    );

    return toOccasion(started, { id: started.hostId, role: 'HOST', name: '', permissions: [] });
  }

  async list(): Promise<OccasionList> {
    const reached = await this.occasions.reachedBy(this.context.phones);

    return {
      occasions: reached
        .map(({ occasion, member }) => toOccasionSummary(occasion, member))
        .toSorted(byWhatComesNext),
    };
  }

  async read(): Promise<Occasion> {
    return toOccasion(await this.occasions.current(), this.context.member);
  }

  async update(change: UpdateOccasion): Promise<Occasion> {
    const { occasion, ceremonies } = await this.occasions.current();

    this.assertChangeable(occasion, change);

    const from = dayOf(occasion.date);

    if (change.date !== undefined && change.date !== from) {
      this.assertNotPast(change.date);
    }

    if (change.place) {
      await this.assertPlace(change.place);
    }

    const setting = change.setting ?? occasion.setting;
    const hasPlace = change.place === undefined ? occasion.localLevelId !== null : !!change.place;

    if (setting === 'HOME' && !hasPlace) {
      throw new OccasionPlaceRequiredError();
    }

    const moved =
      change.date === undefined
        ? []
        : movedCeremonies(
            occasion.kind,
            ceremonies.map(({ id, kind, date }) => ({ id, kind, date: dayOf(date) })),
            from,
            change.date,
          );

    await this.occasions.update(change, moved);

    return this.read();
  }

  async cancel(): Promise<Occasion> {
    const { occasion } = await this.occasions.current();

    if (occasion.status !== 'PLANNING') {
      throw new OccasionNotPlanningError();
    }

    await this.occasions.cancel(this.clock.now());

    return this.read();
  }

  /**
   * The function's public invitation (ADR 0015), which the family shares to any chat, group or
   * post: the storefront's Nepali page, as a household's own link is, for a function still to come.
   */
  async inviteLink(): Promise<InviteLink> {
    const { occasion } = await this.occasions.current();

    if (occasion.status !== 'PLANNING') {
      throw new OccasionNotPlanningError();
    }

    const code = await this.occasions.inviteCode(newInviteCode);

    return {
      code,
      url: `${this.env.get('WEB_URL')}${storefrontPath('ne', `/invite/${code}`)}`,
    };
  }

  /** Today in Nepal or later: a family plans what is still to come. */
  private assertChangeable(occasion: OccasionRow, change: UpdateOccasion): void {
    if (occasion.status !== 'PLANNING') {
      throw new OccasionNotPlanningError();
    }

    const movesIt = [change.date, change.setting, change.place].some((part) => part !== undefined);

    if (occasion.venueBooked === true && movesIt) {
      throw new OccasionDayIsVenuesError();
    }

    // The budget is the money's (decision 1113).
    if (change.budgetMinor !== undefined && !occasionCan(this.context.member, 'MONEY')) {
      throw new OccasionNotAllowedError();
    }
  }

  private assertNotPast(date: string | null): void {
    if (date !== null && date < dateInNepal(this.clock.now())) {
      throw new OccasionDatePassedError();
    }
  }

  private async assertPlace(place: Place | null): Promise<void> {
    if (place && !(await this.places.exists(place))) {
      throw new PlaceNotFoundError();
    }
  }
}

function toOccasion({ occasion, ceremonies }: StartedOccasion, member: MemberAccess): Occasion {
  return {
    ...toOccasionSummary(occasion, member),
    ceremonies: ceremonies.map(toCeremony),
    createdAt: occasion.createdAt.toISOString(),
  };
}
