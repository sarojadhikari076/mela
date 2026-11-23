import { roleCan, type OrganizerCheckStatus } from '@mela/contracts';
import type { RowTone } from '@mela/native/ui/row';
import { useQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useTranslations } from 'use-intl';

import { PaymentsScreen } from '../features/organisation/payments-screen';
import { payoutsQuery, useStripeOnboarding } from '../features/organisation/use-stripe-onboarding';
import { checkQuery } from '../features/rupee-check/check-calls';
import { useActiveOrganisation } from '../shared/organisations';

const CHECK_TONES = {
  DRAFT: 'muted',
  SUBMITTED: 'warning',
  CHANGES_REQUESTED: 'warning',
  APPROVED: 'success',
  REJECTED: 'danger',
} as const satisfies Record<OrganizerCheckStatus, RowTone>;

/** Settings › Organisation › Payments (decision 1025): Stripe's account, and connecting it. */
export default function OrganisationPaymentsRoute() {
  const pages = useTranslations('orgPages');
  const router = useRouter();
  const { organisation } = useActiveOrganisation();
  const orgId = organisation?.id ?? '';
  const payouts = useQuery({ ...payoutsQuery(orgId), enabled: organisation !== null });
  const stripe = useStripeOnboarding(orgId);
  const isRupees = organisation?.currency === 'NPR';
  const check = useQuery({ ...checkQuery(orgId), enabled: organisation !== null && isRupees });
  const checkWords = useTranslations('payoutCheck');
  const canEdit = organisation !== null && roleCan(organisation.role, 'write', 'PayoutAccount');
  const hasAsked = useRef(false);
  const status = payouts.data?.status;

  // Until the account is active, opening the page asks Stripe once where things stand.
  useEffect(() => {
    if (canEdit && !hasAsked.current && (status === 'ACTION_NEEDED' || status === 'IN_REVIEW')) {
      hasAsked.current = true;
      void stripe.refresh();
    }
  }, [canEdit, status, stripe]);

  if (organisation === null) {
    return null;
  }

  return (
    <>
      <Stack.Screen options={{ title: pages('payments') }} />
      <PaymentsScreen
        canEdit={canEdit}
        check={
          check.data && {
            label: checkWords(`status.${check.data.status}.label`),
            description: checkWords(`status.${check.data.status}.description`),
            tone: CHECK_TONES[check.data.status],
          }
        }
        collectsRupees={isRupees}
        currency={organisation.currency}
        failed={payouts.isError}
        isOpening={stripe.isOpening}
        onOpenCheck={() => {
          router.push('/organisation-rupee-check');
        }}
        onConnect={() => {
          void stripe.open();
        }}
        onRetry={() => {
          void payouts.refetch();
        }}
        payouts={payouts.data}
        problem={stripe.problem}
      />
    </>
  );
}
