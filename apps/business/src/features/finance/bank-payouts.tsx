import type { BankPayout, BankPayoutStatus } from '@mela/contracts';
import { formatDayMonthIn, formatMoney } from '@mela/i18n';
import { Icon } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { Notice } from '@mela/native/ui/notice';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Button, Chip } from 'heroui-native';
import { useLocale, useTranslations } from 'use-intl';

import { EmptyLine, Section } from '../../shared/row-list';

/** The colour each status reads in: paid green, not paid red, the rest on their way. */
const STATUS_COLORS: Record<BankPayoutStatus, 'success' | 'danger' | 'warning' | 'default'> = {
  REQUESTED: 'warning',
  APPROVED: 'warning',
  SENT: 'warning',
  PAID: 'success',
  FAILED: 'danger',
  CANCELLED: 'default',
};

/** Why a payout can't be asked for now, or null when it can. */
export type PayoutBlock = 'ownerOnly' | 'needsCheck' | 'nothingAvailable' | null;

export type BankPayoutsProps = {
  /** Undefined until the API has answered. */
  payouts: BankPayout[] | undefined;
  blocked: PayoutBlock;
  /** Whether the account may take back a payout still waiting for Mela's approval. */
  canTakeBack: boolean;
  timeZone: string;
  onAsk: () => void;
  onTakeBack: (payout: BankPayout) => void;
};

type PayoutLineProps = Pick<BankPayoutsProps, 'canTakeBack' | 'timeZone' | 'onTakeBack'> & {
  payout: BankPayout;
};

/**
 * One payout as a ledger line (decision 1015): the account it went to, who asked and any reference
 * or failure under it; the amount at the end with the day it was asked for, and where it is. One
 * still waiting for Mela's approval opens to be taken back.
 */
function PayoutLine({ payout, canTakeBack, timeZone, onTakeBack }: PayoutLineProps) {
  const t = useTranslations('finance.bank');
  const language = useLocale();
  const amount = formatMoney(payout.amount);

  return (
    <ListRow
      accessibilityLabel={t('cancelTitle', { amount })}
      leading={<IconTile name="payout" />}
      onPress={
        canTakeBack && payout.status === 'REQUESTED'
          ? () => {
              onTakeBack(payout);
            }
          : undefined
      }
      subtitle={[
        t('askedBy', { name: payout.requestedByName }),
        payout.bankReference ? t('reference', { reference: payout.bankReference }) : '',
        payout.failureReason ?? '',
      ]
        .filter((part) => part !== '')
        .join(' · ')}
      subtitleLines={2}
      title={t('account', { bank: payout.bankName, last4: payout.accountNumberLast4 })}
      trailing={
        <Chip color={STATUS_COLORS[payout.status]} size="sm" variant="soft">
          {t(`status.${payout.status}`)}
        </Chip>
      }
      value={amount}
      valueDetail={formatDayMonthIn(payout.requestedAt, { timeZone, language })}
    />
  );
}

/**
 * Payouts to the organisation's bank (decision 466): the owner asks for what is available once
 * Mela has checked the account, and everyone who reads payouts sees where each one is. One still
 * waiting for Mela's approval can be taken back.
 */
export function BankPayouts({
  payouts,
  blocked,
  canTakeBack,
  timeZone,
  onAsk,
  onTakeBack,
}: BankPayoutsProps) {
  const t = useTranslations('finance.bank');

  return (
    <Section description={t('description')} title={t('title')}>
      {blocked === null ? (
        <Button onPress={onAsk}>
          <Icon name="payout" size={17} tone="accent-foreground" />
          <Button.Label>{t('ask')}</Button.Label>
        </Button>
      ) : (
        <Notice
          description={blocked === 'needsCheck' ? t('checkOnDashboard') : undefined}
          icon={blocked === 'ownerOnly' ? 'lock' : 'info'}
          isQuiet
          title={t(blocked)}
        />
      )}
      {payouts && payouts.length === 0 && (
        <EmptyLine hint={t('empty.hint')} icon="payout" title={t('empty.title')} />
      )}
      {payouts && payouts.length > 0 && (
        <ListCard inset="leading">
          {payouts.map((payout) => (
            <PayoutLine
              canTakeBack={canTakeBack}
              key={payout.id}
              onTakeBack={onTakeBack}
              payout={payout}
              timeZone={timeZone}
            />
          ))}
        </ListCard>
      )}
    </Section>
  );
}
