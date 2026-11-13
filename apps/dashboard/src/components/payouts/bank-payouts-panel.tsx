import { roleCan, type LedgerBalance, type OrganizationRole } from '@mela/contracts';
import { formatDateIn, formatMoney } from '@mela/i18n';
import NextLink from 'next/link';
import { getLocale, getTimeZone, getTranslations } from 'next-intl/server';

import { getOrganizerCheck, getPayouts } from '../../lib/server/ledger';
import { Panel } from '../../shared/panel';

import { PayoutHistory } from './payout-history';
import { RequestPayout } from './request-payout';

/** The latest payouts, enough to see where each one is; older ones are on the statement. */
const RECENT_PAYOUTS = 10;

export type BankPayoutsPanelProps = {
  organizationId: string;
  role: OrganizationRole;
  balance: LedgerBalance;
};

/**
 * Payouts to the organisation's bank (decision 466): the owner asks for what is available once
 * Mela has checked the account, and everyone who reads payouts sees where each one is.
 */
export async function BankPayoutsPanel({ organizationId, role, balance }: BankPayoutsPanelProps) {
  const [t, language, check, payouts] = await Promise.all([
    getTranslations('payouts.bank'),
    getLocale(),
    getOrganizerCheck(organizationId),
    getPayouts(organizationId, { page: 1, pageSize: RECENT_PAYOUTS }),
  ]);
  const timeZone = await getTimeZone();

  if (!payouts) {
    return null;
  }

  const isOwner = roleCan(role, 'write', 'PayoutAccount');
  const isChecked = check?.canBePaid === true;
  const hasMoney = balance.available.amountMinor > 0;
  let blocked: string | null = null;

  if (!isOwner) {
    blocked = t('ownerOnly');
  } else if (!isChecked) {
    blocked = t('needsCheck');
  } else if (!hasMoney) {
    blocked = t('nothingAvailable');
  }

  return (
    <Panel
      action={
        blocked === null && check ? (
          <RequestPayout
            accountNumberLast4={check.accountNumberLast4}
            available={balance.available}
            bankName={check.bankName}
            organizationId={organizationId}
          />
        ) : (
          <span className="flex max-w-xs flex-col items-end gap-1 text-end text-sm text-muted">
            {blocked}
            {isOwner && !isChecked && (
              <NextLink
                className="font-medium text-accent underline-offset-2 hover:underline"
                href="/settings?tab=payouts"
              >
                {t('checkLink')}
              </NextLink>
            )}
          </span>
        )
      }
      description={t('description')}
      title={t('title')}
    >
      <PayoutHistory
        canEdit={isOwner}
        organizationId={organizationId}
        page={{
          ...payouts,
          items: payouts.items.map((payout) => ({
            ...payout,
            when: formatDateIn(payout.requestedAt, { language, timeZone }),
            amountText: formatMoney(payout.amount),
          })),
        }}
      />
    </Panel>
  );
}
