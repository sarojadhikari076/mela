import {
  EVENT_SCOPED_ROLES,
  PUSH_RECIPIENTS,
  type Language,
  type OrganizationRole,
} from '@mela/contracts';
import { translatorFor } from '@mela/emails';
import { Injectable, type OnModuleInit } from '@nestjs/common';

import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';

import { PersonalPreferences } from '../../identity/index.js';
import { Pushes, type PushWords } from '../../notifications/index.js';
import { MembersRepository } from '../infrastructure/members.repository.js';
import { OrganizationsRepository } from '../infrastructure/organizations.repository.js';
import {
  STAFF_PUSH_TOPIC,
  staffPushSchema,
  type StaffPush,
} from '../infrastructure/staff-pushes.js';

/** What a push says, in one reader's language: what happened, and where. */
function staffPushWords(push: StaffPush, venue: string, language: Language): PushWords {
  const t = translatorFor(language);

  switch (push.kind) {
    case 'NEW_ENQUIRY':
      return {
        title: t('push.newEnquiry.title'),
        body: t('push.newEnquiry.body', { family: push.familyName, venue }),
      };
    case 'MORNING_FUNCTIONS':
      return {
        title: t('push.morningFunctions.title'),
        body: t('push.morningFunctions.body', { count: push.count, venue }),
      };
    case 'PAYMENT_DUE':
      return {
        title: t('push.paymentDue.title'),
        body: t('push.paymentDue.body', { count: push.count, venue }),
      };
    case 'FIRST_SALE':
      return {
        title: t('push.firstSale.title'),
        body: t('push.firstSale.body', { event: push.eventName }),
      };
    case 'SOLD_OUT':
      return {
        title: t('push.soldOut.title'),
        body: t('push.soldOut.body', { ticket: push.ticketName, event: push.eventName }),
      };
    case 'NEW_ISSUE':
      return {
        title: t('push.newIssue.title'),
        body: t('push.newIssue.body', {
          kind: t(`reports.kinds.${push.issueKind}`),
          event: push.eventName,
        }),
      };
  }
}

/** Whether a role works only the events it is put on (doc 03). */
const isEventScoped = (role: OrganizationRole) =>
  EVENT_SCOPED_ROLES.some((scoped) => scoped === role);

/** The screen in Mela Business a tap opens. */
function staffPushPath(push: StaffPush): string {
  switch (push.kind) {
    case 'NEW_ENQUIRY':
      return `/booking/${push.bookingId}`;
    case 'MORNING_FUNCTIONS':
      return '/functions';
    case 'PAYMENT_DUE':
      return '/money';
    case 'FIRST_SALE':
    case 'SOLD_OUT':
      return `/event/${push.eventId}`;
    case 'NEW_ISSUE':
      return `/issue/${push.issueId}`;
  }
}

/** The event a push is about, whose own people alone hear it among the roles scoped to events. */
function eventOf(push: StaffPush): string | null {
  return 'eventId' in push ? push.eventId : null;
}

/**
 * Pushes the team what needs them (decisions 1001 and 1016): to the roles that can act on it, of
 * those scoped to events only the people on its event, less anyone who switched that push off and
 * whoever caused it, on every phone they've signed in to Mela Business on, in each phone's
 * language.
 */
@Injectable()
export class StaffPushesHandler implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly organizations: OrganizationsRepository,
    private readonly members: MembersRepository,
    private readonly preferences: PersonalPreferences,
    private readonly pushes: Pushes,
  ) {}

  onModuleInit(): void {
    this.registry.on(STAFF_PUSH_TOPIC, (payload) => this.send(payload));
  }

  async send(payload: unknown): Promise<void> {
    const push = staffPushSchema.parse(payload);
    const organization = await this.organizations.findById(push.organizationId);

    if (!organization) {
      return;
    }

    const roles = PUSH_RECIPIENTS[push.kind];
    const exceptUserId = push.kind === 'NEW_ENQUIRY' ? push.exceptUserId : null;
    const eventId = eventOf(push);
    // Of the roles scoped to events, only the event's own people (doc 03; ADR 0003).
    const onEvent = eventId ? await this.members.onEvent(push.organizationId, eventId) : null;
    const ids = (await this.members.listMembers(push.organizationId))
      .filter(
        ({ role, userId }) =>
          roles.includes(role) &&
          userId !== exceptUserId &&
          (onEvent === null || !isEventScoped(role) || onEvent.has(userId)),
      )
      .map(({ userId }) => userId);
    const switchedOff = await this.preferences.pushSwitchedOff(ids, push.kind);

    await this.pushes.send({
      userIds: ids.filter((id) => !switchedOff.has(id)),
      app: 'business',
      words: (language) => staffPushWords(push, organization.name, language),
      opens: { organizationId: push.organizationId, path: staffPushPath(push) },
    });
  }
}
