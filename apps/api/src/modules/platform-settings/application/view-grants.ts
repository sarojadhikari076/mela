import { Injectable, Logger } from '@nestjs/common';

import { Clock } from '#core/time/clock.js';

import {
  ViewGrantsRepository,
  type ViewGrantRow,
} from '../infrastructure/view-grants.repository.js';

/**
 * Whether a member of staff is viewing an organisation now (decision 499), for `PolicyGuard` and
 * `/v1/me`. Asked only for someone who isn't a member, so it costs a member nothing.
 */
@Injectable()
export class ViewGrants {
  private readonly logger = new Logger(ViewGrants.name);
  /** Requests read under a staff view, by the grant, until they answer (decision 807). */
  private readonly viewing = new WeakMap<object, string>();

  constructor(
    private readonly grants: ViewGrantsRepository,
    private readonly clock: Clock,
  ) {}

  current(staffUserId: string): Promise<ViewGrantRow | null> {
    return this.grants.open(staffUserId, this.clock.now());
  }

  async activeFor(staffUserId: string, organizationId: string): Promise<ViewGrantRow | null> {
    const grant = await this.current(staffUserId);

    return grant?.organizationId === organizationId ? grant : null;
  }

  /** Marks a request as read under `grantId`. `StaffViewPages` notes its page once it answers. */
  markViewing(request: object, grantId: string): void {
    this.viewing.set(request, grantId);
  }

  grantFor(request: object): string | undefined {
    return this.viewing.get(request);
  }

  /** Never fails the read it describes: a page that loaded is shown even if noting it failed. */
  noteViewed(grantId: string, path: string): void {
    this.grants.noteViewed(grantId, path).catch((error: unknown) => {
      this.logger.warn({ err: error }, 'A viewed page was not noted');
    });
  }
}
