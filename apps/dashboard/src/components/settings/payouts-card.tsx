'use client';

import { CreditCard } from '@gravity-ui/icons';
import { CardContent, CardHeader, CardRoot, CardTitle, Chip, Paragraph } from '@heroui/react';
import { attempt, stripeControllerOnboardingLink, stripeControllerRefresh } from '@mela/api-client';
import {
  CURRENCY_NAMES,
  type CurrencyCode,
  type PayoutAccount,
  type PayoutStatus,
} from '@mela/contracts';
import { Problem, PendingButton } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';

const STRIPE_UNREACHABLE = "We couldn't reach Stripe. Try again in a moment.";
const EXPIRED = 'That Stripe link has expired. Choose Continue with Stripe for a new one.';

const STATUS: Record<
  PayoutStatus,
  { label: string; color: 'default' | 'warning' | 'success' | 'danger'; description: string }
> = {
  NOT_CONNECTED: {
    label: 'Not connected',
    color: 'default',
    description:
      'Connect Stripe so ticket money reaches your bank account. Stripe checks your details, and Mela never sees your bank account or ID.',
  },
  ACTION_NEEDED: {
    label: 'Needs your details',
    color: 'warning',
    description: 'Stripe needs a few more details before you can sell paid tickets.',
  },
  IN_REVIEW: {
    label: 'In review',
    color: 'warning',
    description: 'Stripe is checking your details. Come back to this page to see the result.',
  },
  ACTIVE: {
    label: 'Active',
    color: 'success',
    description: "You can sell paid tickets. Buyers' payments go to your Stripe account.",
  },
  DISCONNECTED: {
    label: 'Disconnected',
    color: 'danger',
    description:
      "The Stripe account was closed or disconnected from Mela, so paid tickets can't be sold. Connecting again sets up a new account. Earlier orders stay with the old one.",
  },
};

const ACTION_LABELS: Partial<Record<PayoutStatus, string>> = {
  NOT_CONNECTED: 'Connect Stripe',
  DISCONNECTED: 'Connect Stripe again',
  ACTION_NEEDED: 'Continue with Stripe',
};

export type PayoutsCardProps = {
  organizationId: string;
  /** The organisation's, which decides where a new Stripe account opens (decision 433). */
  currency: CurrencyCode;
  payouts: PayoutAccount;
  canEdit: boolean;
  hasReturned: boolean;
  hasExpired: boolean;
};

export function PayoutsCard({
  organizationId,
  payouts: { status, detailsDue, isAvailable, isOffered },
  currency,
  canEdit,
  hasReturned,
  hasExpired,
}: PayoutsCardProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(hasExpired ? EXPIRED : null);
  const [isOpening, setIsOpening] = useState(false);
  const hasRefreshed = useRef(false);
  const { label, color, description } = STATUS[status];
  const action = ACTION_LABELS[status] ?? (detailsDue ? 'Update your details' : undefined);

  const isConnecting = status === 'ACTION_NEEDED' || status === 'IN_REVIEW';

  // Coming back from Stripe proves nothing, and a webhook can be missed, so until the account is
  // active each visit asks the API where things really stand.
  useEffect(() => {
    if (!canEdit || !(hasReturned || isConnecting) || hasRefreshed.current) {
      return;
    }

    hasRefreshed.current = true;
    void stripeControllerRefresh({ client: browserApi, path: { orgId: organizationId } })
      .catch(() => undefined)
      .finally(() => {
        if (hasReturned) {
          router.replace('/settings?tab=payouts');
        }

        router.refresh();
      });
  }, [canEdit, hasReturned, isConnecting, organizationId, router]);

  async function open() {
    setError(null);
    setIsOpening(true);

    const result = await attempt(
      () =>
        stripeControllerOnboardingLink({
          client: browserApi,
          path: { orgId: organizationId },
        }),
      STRIPE_UNREACHABLE,
    );

    if (result.ok && result.data) {
      window.location.assign(result.data.url);
      return;
    }

    setError(result.ok ? STRIPE_UNREACHABLE : result.message);

    setIsOpening(false);
  }

  return (
    <CardRoot id="payouts">
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle>Stripe payouts</CardTitle>
        <Chip color={color} size="sm" variant="soft">
          {label}
        </Chip>
      </CardHeader>
      <CardContent className="flex flex-col items-start gap-4">
        {error && <Problem message={error} />}
        <Paragraph size="sm">
          {isOffered
            ? description
            : `Stripe doesn’t pay out in ${CURRENCY_NAMES[currency]}, so there is nothing to connect here. Rupee tickets are paid through Khalti or eSewa and collected by Mela, and paying you out in rupees comes next.`}
        </Paragraph>
        {status === 'ACTIVE' && detailsDue && (
          <Paragraph size="sm">
            Stripe needs more details soon. Update them to keep selling.
          </Paragraph>
        )}
        {!isAvailable && status !== 'ACTIVE' && (
          <Paragraph size="sm">
            Stripe isn’t set up on this server yet, so nothing can be connected.
          </Paragraph>
        )}
        {!canEdit && (
          <Paragraph size="sm">Only the organisation’s owner can change this.</Paragraph>
        )}
        {canEdit && isAvailable && isOffered && action && (
          <PendingButton icon={CreditCard} isPending={isOpening} onPress={() => void open()}>
            {action}
          </PendingButton>
        )}
      </CardContent>
    </CardRoot>
  );
}
