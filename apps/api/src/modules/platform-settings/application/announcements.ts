import type { AnnouncementList } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { DomainError } from '#core/errors/domain-error.js';
import { Clock } from '#core/time/clock.js';

import { AnnouncementsRepository } from '../infrastructure/announcements.repository.js';

class AnnouncementNotFoundError extends DomainError {
  readonly code = 'ANNOUNCEMENT_NOT_FOUND';
  readonly status = 404;
  readonly title = 'There is no such notice';
}

/** What an organiser's dashboard shows from Mela, and putting a notice away (decision 500). */
@Injectable()
export class Announcements {
  constructor(
    private readonly announcements: AnnouncementsRepository,
    private readonly clock: Clock,
  ) {}

  async forMember(organizationId: string, userId: string): Promise<AnnouncementList> {
    const currency = await this.announcements.currencyOf(organizationId);

    return {
      items:
        currency === null
          ? []
          : await this.announcements.showing(
              { organizationId, currency },
              userId,
              this.clock.now(),
            ),
    };
  }

  async dismiss(announcementId: string, userId: string): Promise<void> {
    if (!(await this.announcements.dismiss(announcementId, userId))) {
      throw new AnnouncementNotFoundError();
    }
  }
}
