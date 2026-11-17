'use client';

import type {
  CurrencyCode,
  FeatureMap,
  OrganizationOffers,
  OrganizationPlan,
} from '@mela/contracts';
import { feeScheduleFor, type FeeSchedule } from '@mela/pricing';
import { createContext, useContext, type ReactNode } from 'react';

const PlanContext = createContext<OrganizationPlan | null>(null);
const FeaturesContext = createContext<FeatureMap | null>(null);
const OffersContext = createContext<OrganizationOffers>('TICKETS');

export type PlanProviderProps = {
  plan: OrganizationPlan | null;
  /** What Mela has switched on for the active organisation, from `/v1/me` (decision 498). */
  features: FeatureMap | null;
  /** Tickets, a venue or both (decision 670), for words that read differently at a venue. */
  offers: OrganizationOffers;
  children: ReactNode;
};

/**
 * The active organisation's terms with Mela, read once by the layout, so every price preview in
 * the dashboard quotes the fee checkout will really charge, an override included (decision 494).
 */
export function PlanProvider({ plan, features, offers, children }: PlanProviderProps) {
  return (
    <PlanContext value={plan}>
      <FeaturesContext value={features}>
        <OffersContext value={offers}>{children}</OffersContext>
      </FeaturesContext>
    </PlanContext>
  );
}

/** What the active organisation offers. Tickets outside one, as every organisation once did. */
export function useOffers(): OrganizationOffers {
  return useContext(OffersContext);
}

/** Null only outside an organisation, where nothing is hidden. */
export function useFeatures(): FeatureMap | null {
  return useContext(FeaturesContext);
}

function usePlan(): OrganizationPlan | null {
  return useContext(PlanContext);
}

/**
 * The organisation's fee in a currency. Mela's default stands in only while the plan couldn't be
 * read, so a preview is never blank; checkout prices on the server either way.
 */
export function useFeeSchedules(): (currency: CurrencyCode) => FeeSchedule {
  const plan = usePlan();

  return (currency) => {
    const fee = plan?.fees.find((candidate) => candidate.currency === currency);

    return fee
      ? { percentBp: fee.percentBp, fixedMinor: fee.fixedMinor, capMinor: fee.capMinor }
      : feeScheduleFor(currency);
  };
}
