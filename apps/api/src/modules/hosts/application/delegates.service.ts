import { isUuid, type DelegateChange, type DelegateView, type NewDelegate } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import type { FamilyCredential } from '#core/family-proof/family-callers.js';
import { PhoneNotTextableError } from '#core/sms/sms-errors.js';
import { TenantPrismaService } from '#core/tenancy/tenant-prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { LookupContacts } from '../../ticketing/index.js';
import { canDo, delegateProblem, type DelegateProblem } from '../domain/family-access.js';
import {
  DelegateExistsError,
  DelegateIsHostError,
  DelegateLimitError,
  DelegateNotFoundError,
  NotTheHostError,
} from '../domain/host-errors.js';
import { asLive, DelegatesRepository } from '../infrastructure/delegates.repository.js';

import { FamilyPages, type OpenedBooking } from './family-pages.js';

const PROBLEMS: Record<DelegateProblem, () => Error> = {
  IS_HOST: () => new DelegateIsHostError(),
  EXISTS: () => new DelegateExistsError(),
  LIMIT: () => new DelegateLimitError(),
};

/**
 * The people a host trusts with their booking (P2a, decision 924). Only the host adds, changes or
 * removes them, so every way in traces back to the host's choice. Each change is one transaction
 * under the booking's own lock, so two adds can't pass the limit together. None of it reaches the
 * venue's audit log, which the venue's admins read (rule 4): the rows themselves, removed and not
 * deleted, are the family's record.
 */
@Injectable()
export class Delegates {
  constructor(
    private readonly pages: FamilyPages,
    private readonly delegates: DelegatesRepository,
    private readonly contacts: LookupContacts,
    private readonly prisma: TenantPrismaService,
    private readonly clock: Clock,
  ) {}

  add(credential: FamilyCredential, bookingId: string, input: NewDelegate): Promise<DelegateView> {
    return this.asHost(credential, bookingId, async ({ facts }) => {
      const contact = this.contacts.read({ phone: input.phone, country: input.country });

      if (!('phone' in contact)) {
        throw new PhoneNotTextableError();
      }

      return this.prisma.client.$transaction(async (transaction) => {
        await this.delegates.lock(transaction, bookingId);

        const live = await this.delegates.live(bookingId, transaction);
        const problem = delegateProblem(
          { familyPhone: facts.familyPhone },
          asLive(live),
          contact.phone,
        );

        if (problem) {
          throw PROBLEMS[problem]();
        }

        return this.delegates.add(transaction, bookingId, {
          name: input.name,
          phone: contact.phone,
          permissions: input.permissions,
        });
      });
    });
  }

  change(
    credential: FamilyCredential,
    bookingId: string,
    delegateId: string,
    { permissions }: DelegateChange,
  ): Promise<DelegateView> {
    return this.asHost(credential, bookingId, async () => {
      if (!isUuid(delegateId)) {
        throw new DelegateNotFoundError();
      }

      const changed = await this.prisma.client.$transaction(async (transaction) => {
        await this.delegates.lock(transaction, bookingId);

        return this.delegates.change(transaction, bookingId, delegateId, permissions);
      });

      if (changed === null) {
        throw new DelegateNotFoundError();
      }

      return changed;
    });
  }

  remove(credential: FamilyCredential, bookingId: string, delegateId: string): Promise<void> {
    return this.asHost(credential, bookingId, async () => {
      const removed =
        isUuid(delegateId) &&
        (await this.prisma.client.$transaction(async (transaction) => {
          await this.delegates.lock(transaction, bookingId);

          return this.delegates.remove(transaction, bookingId, delegateId, this.clock.now());
        }));

      if (!removed) {
        throw new DelegateNotFoundError();
      }
    });
  }

  private async asHost<Result>(
    credential: FamilyCredential,
    bookingId: string,
    work: (opened: OpenedBooking) => Promise<Result>,
  ): Promise<Result> {
    return this.pages.open(await this.pages.callerOf(credential), bookingId, (opened) => {
      if (!canDo(opened.access, 'DELEGATES')) {
        throw new NotTheHostError();
      }

      return work(opened);
    });
  }
}
