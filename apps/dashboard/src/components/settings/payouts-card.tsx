'use client';

import { CreditCard } from '@gravity-ui/icons';
import { CardContent, CardHeader, CardRoot, CardTitle, Paragraph } from '@heroui/react';
import { attempt, stripeControllerOnboardingLink, stripeControllerRefresh } from '@mela/api-client';
import type { CurrencyCode, PayoutAccount, PayoutStatus } from '@mela/contracts';
import { PendingButton, Problem, STATUS_TONES, StatusChip } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';

/** The statuses that offer a button, which also decides the words on it. */
const ACTION_STATUSES = ['NOT_CONNECTED', 'DISCONNECTED', 'ACTION_NEEDED'] as const;

const isActionStatus = (status: PayoutStatus): status is (typeof ACTION_STATUSES)[number] =>
  ACTION_STATUSES.some((candidate) => candidate === status);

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
  const t = useTranslations('settings.payouts');
  const sayProblem = useProblem();
  const names = useTranslations('currencies');
  const router = useRouter();
  const [error, setError] = useState<string | null>(hasExpired ? t('expired') : null);
  const [isOpening, setIsOpening] = useState(false);
  const hasRefreshed = useRef(false);
  const action = isActionStatus(status)
    ? t(`status.${status}.action`)
    : detailsDue
      ? t('updateDetails')
      : undefined;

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
          router.replace('/settings/payments');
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
      t('unreachable'),
    );

    if (result.ok && result.data) {
      window.location.assign(result.data.url);
      return;
    }

    setError(result.ok ? t('unreachable') : sayProblem(result, t('unreachable')));

    setIsOpening(false);
  }

  return (
    // The padding of every other settings card, so their words start on one edge.
    <CardRoot className="p-5" id="payouts">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <CardTitle className="min-w-0 grow basis-40">{t('title')}</CardTitle>
        <StatusChip tone={STATUS_TONES.payments[status]}>{t(`status.${status}.label`)}</StatusChip>
      </CardHeader>
      <CardContent className="flex flex-col items-start gap-4">
        {error && <Problem message={error} />}
        <Paragraph size="sm">
          {isOffered
            ? t(`status.${status}.description`)
            : t('notOffered', { currency: names(currency) })}
        </Paragraph>
        {status === 'ACTIVE' && detailsDue && <Paragraph size="sm">{t('detailsSoon')}</Paragraph>}
        {!isAvailable && status !== 'ACTIVE' && <Paragraph size="sm">{t('notSetUp')}</Paragraph>}
        {!canEdit && <Paragraph size="sm">{t('ownerOnly')}</Paragraph>}
        {canEdit && isAvailable && isOffered && action && (
          <PendingButton icon={CreditCard} isPending={isOpening} onPress={() => void open()}>
            {action}
          </PendingButton>
        )}
      </CardContent>
    </CardRoot>
  );
}
