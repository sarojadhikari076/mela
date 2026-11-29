import type { InvitationChannel, Language } from '@mela/contracts';
import { renderFunctionInvitationEmail, type InvitedPlace } from '@mela/emails';
import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

import { EnvService } from '#core/config/env.service.js';
import { EmailSender } from '#core/email/email-sender.js';
import { OccasionContext } from '#core/occasion-scope/occasion-context.js';
import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';
import { SmsUnavailableError } from '#core/sms/sms-errors.js';
import { Clock } from '#core/time/clock.js';

import { OccasionFacts, type InvitedFacts } from '../../occasions/index.js';
import { InviteNotTextedError } from '../domain/guest-errors.js';
import { invitationChannel } from '../domain/invitation-channel.js';
import { inviteLinkOf, signInvite } from '../domain/invite-token.js';
import {
  HouseholdsRepository,
  type HouseholdRow,
} from '../infrastructure/households.repository.js';

import { GuestAccounts } from './guest-accounts.js';
import type { GuestFunction } from './guest-function.js';
import { GuestFunctions } from './guest-functions.js';
import { GuestTexts } from './guest-texts.js';
import { contactsOf } from './household-reach.js';
import { HOUSEHOLD_INVITATION_TOPIC, householdInvitationSchema } from './invitation-sends.js';

/** A guest reads Nepali first, as the household's own link opens the storefront's Nepali page. */
const GUEST_LANGUAGE: Language = 'ne';

type Delivery = { guestFunction: GuestFunction; invited: InvitedFacts; household: HouseholdRow };

const sameMoment = (a: Date | null, b: Date | null) =>
  (a?.getTime() ?? null) === (b?.getTime() ?? null);

/** Where the email says the function is, in the guest's language; null while it is undecided. */
function placeOf({ function: invited, localLevel }: InvitedFacts): InvitedPlace | null {
  if (invited.venueName !== null) {
    return { venue: invited.venueName };
  }

  return localLevel && invited.place
    ? { localLevel: localLevel[GUEST_LANGUAGE], ward: invited.place.ward }
    : null;
}

/**
 * Delivers a household's invitation (ADR 0015), the best way Mela has to reach it: to every Mela
 * account that proved its mobile or address, which finds it in its own Invitations and is pushed
 * it; else by email to its address; else by text to its mobile, where the function's organisation
 * texts, which only a palace's does, on its plan (decision 738). One it can't reach stays unsent,
 * for the family to share by hand. The household then says how it was sent. Only while it stands
 * as the family sent it, on a function still to come, so a job seen twice sends nothing more.
 */
@Injectable()
export class InvitationDelivery implements OnModuleInit {
  private readonly logger = new Logger(InvitationDelivery.name);

  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly functions: GuestFunctions,
    private readonly facts: OccasionFacts,
    private readonly households: HouseholdsRepository,
    private readonly accounts: GuestAccounts,
    private readonly texts: GuestTexts,
    private readonly emails: EmailSender,
    private readonly occasion: OccasionContext,
    private readonly cls: ClsService,
    private readonly env: EnvService,
    private readonly clock: Clock,
  ) {}

  onModuleInit(): void {
    this.registry.on(HOUSEHOLD_INVITATION_TOPIC, (payload) => this.deliver(payload));
  }

  async deliver(payload: unknown): Promise<void> {
    const { occasionId, householdId, sentAfter } = householdInvitationSchema.parse(payload);
    const after = sentAfter === null ? null : new Date(sentAfter);

    await this.cls.run(async () => {
      const guestFunction = await this.functions.enter(occasionId);
      const invited = await this.facts.invited(occasionId);

      // Called off, done, or no longer the family's since the family pressed Send.
      if (!guestFunction || invited?.status !== 'PLANNING') {
        return;
      }

      this.occasion.enterFunction(occasionId);

      const household = await this.households.one(householdId);

      // Removed since, or delivered already: a retried job, or a second send that came first.
      if (!household || !sameMoment(household.invitedAt, after)) {
        return;
      }

      const via = await this.send({ guestFunction, invited, household });

      if (via === null) {
        this.logger.log({ householdId }, 'An invitation Mela had no way to send');

        return;
      }

      await this.households.markInvited(householdId, after, this.clock.now(), via);
    });
  }

  private async send({
    guestFunction,
    invited,
    household,
  }: Delivery): Promise<InvitationChannel | null> {
    const secret = this.env.get('TICKET_SIGNING_SECRET');
    const { id, phone, email } = household;
    const link = inviteLinkOf(this.env.get('WEB_URL'), id, secret);
    // Pushed to each account as it is found: one that reaches any is sent no email or text.
    const reachesAnAccount = await this.accounts.invite(contactsOf(household), {
      householdId: id,
      token: signInvite(id, secret),
      functionName: invited.function.name,
    });
    const channel = invitationChannel(household, {
      reachesAnAccount,
      texts: guestFunction.bookingId !== null,
    });

    if (channel === 'EMAIL' && email !== null) {
      await this.email(email, { guestFunction, invited, household }, link);

      return 'EMAIL';
    }

    if (channel === 'SMS' && phone !== null) {
      return (await this.text(phone, guestFunction, id, link)) ? 'SMS' : null;
    }

    return channel === 'APP' ? 'APP' : null;
  }

  private async email(to: string, { invited, household }: Delivery, link: string) {
    const rendered = await renderFunctionInvitationEmail({
      site: this.emails.site,
      language: GUEST_LANGUAGE,
      functionName: invited.function.name,
      householdName: household.name,
      date: invited.function.date,
      place: placeOf(invited),
      link,
    });

    // Inside the outbox job, so a retried one sends nothing twice (decision 810).
    await this.emails.send({ to, ...rendered, tag: 'function-invitation' });
  }

  /** On a palace's plan only, behind its SMS switch and limits (decisions 738 and 1121). */
  private async text(
    phone: string,
    guestFunction: GuestFunction,
    householdId: string,
    link: string,
  ): Promise<boolean> {
    if (guestFunction.bookingId === null) {
      return false;
    }

    try {
      await this.texts.invite({
        organizationId: guestFunction.organizationId,
        bookingId: guestFunction.bookingId,
        householdId,
        phone,
        family: guestFunction.familyName,
        link,
      });

      return true;
    } catch (error) {
      if (error instanceof SmsUnavailableError || error instanceof InviteNotTextedError) {
        return false;
      }

      throw error;
    }
  }
}
