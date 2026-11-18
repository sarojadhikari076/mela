import {
  includesLine,
  roleCan,
  sellsOnlineIn,
  type FeatureMap,
  type OrganizationOffers,
  type OrganizationReadiness,
  type OrganizationRole,
  type ReadinessStep,
} from '@mela/contracts';

/** What the organisation has done so far, read in one go (decision 765). */
export type ReadinessFacts = {
  offers: OrganizationOffers;
  currency: string;
  role: OrganizationRole;
  features: FeatureMap;
  /** The newest draft, which the ticket and publish steps send the organiser to. */
  draftSlug: string | null;
  hasEvent: boolean;
  hasTicket: boolean;
  hasPublished: boolean;
  /** Stripe takes charges for it, and nobody has disconnected it. */
  hasStripe: boolean;
  /** Mela has checked who is paid out in rupees (decision 464). */
  isIdentityApproved: boolean;
  hasHalls: boolean;
  hasPrices: boolean;
  hasTerms: boolean;
  hasProfile: boolean;
  hasTeam: boolean;
  /** Two-step is on, or the account has no password and signs in through Google or Apple. */
  hasTwoStep: boolean;
  /** The first order or booking: from then on the organisation knows its way round. */
  hasBusiness: boolean;
  hiddenAt: Date | null;
};

type Candidate = ReadinessStep & { canTake: boolean; isShown: boolean };

const status = (isDone: boolean): ReadinessStep['status'] => (isDone ? 'done' : 'todo');

function ticketSteps(facts: ReadinessFacts): Candidate[] {
  const { role, draftSlug, currency } = facts;
  const canEdit = roleCan(role, 'write', 'Event');
  const canPayOut = roleCan(role, 'write', 'PayoutAccount');
  const draft = draftSlug === null ? '/events' : `/events/${draftSlug}`;
  const isRupees = currency === 'NPR';
  const isOnline = sellsOnlineIn(currency, facts.features);
  const step = (id: ReadinessStep['id'], isDone: boolean, href: string, canTake: boolean) => ({
    id,
    status: status(isDone),
    required: true,
    href,
    canTake,
    isShown: true,
  });

  return [
    step('event', facts.hasEvent, '/events/new', canEdit),
    step('ticket', facts.hasTicket, draftSlug === null ? '/events' : `${draft}/tickets`, canEdit),
    step('publish', facts.hasPublished, draft, canEdit),
    // Rupee payments wait on Nepal's wallets (launch scope): free tickets and the door still sell.
    isRupees
      ? {
          id: 'payments',
          status: isOnline ? 'done' : 'comingSoon',
          required: false,
          href: null,
          canTake: canPayOut,
          isShown: true,
        }
      : step('payments', facts.hasStripe, '/settings?tab=payouts', canPayOut),
    {
      ...step('identity', facts.isIdentityApproved, '/settings?tab=payouts', canPayOut),
      required: false,
      isShown: isRupees,
    },
  ];
}

function venueSteps(facts: ReadinessFacts): Candidate[] {
  const canTake = roleCan(facts.role, 'write', 'Hall');
  const step = (id: ReadinessStep['id'], isDone: boolean, tab: string): Candidate => ({
    id,
    status: status(isDone),
    required: true,
    href: `/venue?tab=${tab}&setup=1`,
    canTake,
    isShown: true,
  });

  return [
    step('halls', facts.hasHalls, 'halls'),
    step('prices', facts.hasPrices, 'prices'),
    step('terms', facts.hasTerms, 'terms'),
  ];
}

function optionalSteps(facts: ReadinessFacts): Candidate[] {
  const { role } = facts;
  const step = (id: ReadinessStep['id'], isDone: boolean, href: string, canTake: boolean) => ({
    id,
    status: status(isDone),
    required: false,
    href,
    canTake,
    isShown: true,
  });

  return [
    step(
      'profile',
      facts.hasProfile,
      '/settings?tab=profile',
      roleCan(role, 'write', 'Organization'),
    ),
    step('team', facts.hasTeam, '/team', roleCan(role, 'write', 'Team')),
    // Enforced when a refund or payout is made anyway, so it never blocks the card (UX-5).
    step(
      'twoStep',
      facts.hasTwoStep,
      '/security',
      roleCan(role, 'write', 'PayoutAccount') || roleCan(role, 'refund', 'Order'),
    ),
  ];
}

/**
 * The steps this member can take, for the lines the organisation runs: an account and an
 * organisation, which exist by now, then a first event, ticket, publish and a way to be paid, or
 * a venue's halls, price card and terms. A step the member's role can't take is left out.
 */
export function readinessFor(facts: ReadinessFacts): OrganizationReadiness {
  const done = (id: ReadinessStep['id']): Candidate => ({
    id,
    status: 'done',
    required: true,
    href: null,
    canTake: true,
    isShown: true,
  });
  const candidates = [
    done('account'),
    done('organisation'),
    ...(includesLine(facts.offers, 'tickets') ? ticketSteps(facts) : []),
    ...(includesLine(facts.offers, 'venue') ? venueSteps(facts) : []),
    ...optionalSteps(facts),
  ];
  const steps = candidates
    .filter(({ canTake, isShown }) => canTake && isShown)
    .map(({ id, status: state, required, href }) => ({ id, status: state, required, href }));
  const isComplete = steps.every(({ required, status: state }) => !required || state === 'done');

  return {
    steps,
    isHidden: facts.hiddenAt !== null || facts.hasBusiness || isComplete,
    hiddenAt: facts.hiddenAt?.toISOString() ?? null,
  };
}
