import { Circle, CircleCheckFill } from '@gravity-ui/icons';
import { Card, Heading, Paragraph } from '@heroui/react';
import {
  includesLine,
  roleCan,
  type CurrentUser,
  type Membership,
  type ProductLine,
  type VenueSetup,
} from '@mela/contracts';
import type { Route } from 'next';
import { getTranslations } from 'next-intl/server';

import { getOrganizerCheck } from '../../lib/server/ledger';
import {
  getMembers,
  getOrganizationPayouts,
  getOrganizationPublicProfile,
} from '../../lib/server/session';
import { getVenueSetup } from '../../lib/server/venue';
import { ActionLink } from '../../shared/action-link';

type Step = 'event' | 'halls' | 'payouts' | 'prices' | 'profile' | 'security' | 'team' | 'terms';

type StepState = { step: Step; href: string; isDone: boolean; isOptional: boolean };

/** A step a product line needs: a venue sells no tickets, so it has none to be paid out for. */
type ShownStep = StepState & { isShown: boolean; line?: ProductLine };

export type GetStartedProps = {
  organization: Membership;
  user: Pick<CurrentUser, 'hasPassword' | 'twoFactor'>;
  hasEvent: boolean;
};

/**
 * Whether money can reach this organiser yet. Rupees are collected by Mela and paid out once it
 * has checked who they are (decision 464); every other currency is Stripe's to pay out.
 */
async function canBePaid({ id, currency }: Membership): Promise<boolean> {
  if (currency === 'NPR') {
    return (await getOrganizerCheck(id).catch(() => null))?.status === 'APPROVED';
  }

  return (await getOrganizationPayouts(id).catch(() => null))?.status === 'ACTIVE';
}

/** A venue's first steps: what it lets, what it charges, and on what terms (doc 22). */
function venueSteps(role: Membership['role'], venue: VenueSetup | null): ShownStep[] {
  const isShown = roleCan(role, 'write', 'Hall');
  const shown = (step: Step, href: string, isDone: boolean): ShownStep => ({
    step,
    href,
    isDone,
    isOptional: false,
    isShown,
    line: 'venue',
  });

  return [
    shown('halls', '/venue', (venue?.halls.length ?? 0) > 0),
    shown('prices', '/venue?tab=prices', (venue?.packages.length ?? 0) > 0),
    shown('terms', '/venue?tab=terms', venue !== null && venue.terms !== null),
  ];
}

/** What this person can do towards a first sale. A step their role can't take is left out. */
async function stepsFor({ organization, user, hasEvent }: GetStartedProps): Promise<StepState[]> {
  const { id, role } = organization;
  const [isPaid, venue, profile, members] = await Promise.all([
    includesLine(organization.offers, 'tickets') ? canBePaid(organization) : false,
    includesLine(organization.offers, 'venue') ? getVenueSetup(id).catch(() => null) : null,
    getOrganizationPublicProfile(id).catch(() => null),
    getMembers(id, { page: 1, pageSize: 2 }).catch(() => null),
  ]);
  const steps: ShownStep[] = [
    {
      step: 'event',
      href: '/events/new',
      isDone: hasEvent,
      isOptional: false,
      isShown: roleCan(role, 'write', 'Event'),
      line: 'tickets',
    },
    {
      step: 'payouts',
      href: '/settings?tab=payouts',
      isDone: isPaid,
      isOptional: false,
      isShown: roleCan(role, 'write', 'PayoutAccount'),
      line: 'tickets',
    },
    ...venueSteps(role, venue),
    {
      step: 'security',
      href: '/security',
      // An account with no password signs in through Google or Apple, which checks who it is.
      isDone: user.twoFactor.enabled || !user.hasPassword,
      isOptional: false,
      isShown: roleCan(role, 'write', 'PayoutAccount') || roleCan(role, 'refund', 'Order'),
    },
    {
      step: 'profile',
      href: '/settings?tab=profile',
      isDone: (profile?.about ?? '') !== '',
      isOptional: true,
      isShown: roleCan(role, 'write', 'Organization'),
    },
    {
      step: 'team',
      href: '/team',
      isDone: (members?.total ?? 0) > 1,
      isOptional: true,
      isShown: roleCan(role, 'write', 'Team'),
    },
  ];

  return steps.filter(
    ({ isShown, line }) =>
      isShown && (line === undefined || includesLine(organization.offers, line)),
  );
}

/**
 * A new organisation's first screen (decision 598): the few steps between signing up and a first
 * sale, each a link to where it is done, in place of charts with nothing in them. It reads what
 * is already true, so it can't disagree with the pages it points at, and it goes once an order
 * has been taken.
 */
export async function GetStarted(props: GetStartedProps) {
  const [t, steps] = await Promise.all([getTranslations('getStarted'), stepsFor(props)]);
  const required = steps.filter(({ isOptional }) => !isOptional);
  const done = required.filter(({ isDone }) => isDone).length;

  if (steps.length === 0) {
    return null;
  }

  return (
    <section aria-label={t('title')}>
      <Card className="gap-5 p-5">
        <div className="flex flex-col gap-0.5">
          <Heading level={2} className="text-base font-semibold">
            {t('title')}
          </Heading>
          <Paragraph size="sm" className="text-muted">
            {done === required.length
              ? t('allDone')
              : t('progress', { done, total: required.length })}
          </Paragraph>
        </div>
        <ol className="flex flex-col divide-y divide-separator">
          {steps.map(({ step, href, isDone, isOptional }) => (
            <li key={step} className="flex min-h-14 items-center gap-3 py-3 first:pt-0 last:pb-0">
              {isDone ? (
                <CircleCheckFill aria-hidden className="size-5 shrink-0 text-success" />
              ) : (
                <Circle aria-hidden className="size-5 shrink-0 text-muted" />
              )}
              <span className="flex min-w-0 grow flex-col">
                <span className={`text-sm font-medium ${isDone ? 'text-muted' : ''}`}>
                  <span className="sr-only">{isDone ? t('done') : t('toDo')}</span>
                  {t(`steps.${step}.title`)}
                </span>
                <span className="text-xs text-muted">
                  {isOptional && `${t('optional')} · `}
                  {t(`steps.${step}.why`)}
                </span>
              </span>
              {!isDone && (
                <ActionLink href={href as Route}>
                  {t(`steps.${step}.action`)}
                  <span className="sr-only">: {t(`steps.${step}.title`)}</span>
                </ActionLink>
              )}
            </li>
          ))}
        </ol>
      </Card>
    </section>
  );
}
