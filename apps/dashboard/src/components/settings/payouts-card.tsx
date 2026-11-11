'use client';

import { CreditCard } from '@gravity-ui/icons';
import { CardContent, CardHeader, CardRoot, CardTitle, Chip, Paragraph } from '@heroui/react';
import { attempt, stripeControllerOnboardingLink, stripeControllerRefresh } from '@mela/api-client';
import type { CurrencyCode, PayoutAccount, PayoutStatus } from '@mela/contracts';
import { Problem, PendingButton } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';

const COLORS: Record<PayoutStatus, 'default' | 'warning' | 'success' | 'danger'> = {
  NOT_CONNECTED: 'default',
  ACTION_NEEDED: 'warning',
  IN_REVIEW: 'warning',
  ACTIVE: 'success',
  DISCONNECTED: 'danger',
};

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
    <CardRoot id="payouts">
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle>{t('title')}</CardTitle>
        <Chip color={COLORS[status]} size="sm" variant="soft">
          {t(`status.${status}.label`)}
        </Chip>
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
