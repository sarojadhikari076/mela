import type { BankPayout, BankPayoutStatus } from '@mela/contracts';
import { formatDateIn, formatMoney } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Button, Chip } from 'heroui-native';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { EmptyLine, RowList, Section } from '../../shared/row-list';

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
  const language = useLocale();

  return (
    <Section description={t('description')} title={t('title')}>
      {blocked === null ? (
        <Button onPress={onAsk}>{t('ask')}</Button>
      ) : (
        <View className="gap-1">
          <Text className="text-sm text-muted">{t(blocked)}</Text>
          {blocked === 'needsCheck' && (
            <Text className="text-sm text-muted">{t('checkOnDashboard')}</Text>
          )}
        </View>
      )}
      {payouts && payouts.length === 0 && (
        <EmptyLine hint={t('empty.hint')} title={t('empty.title')} />
      )}
      {payouts && payouts.length > 0 && (
        <RowList
          rows={payouts.map((payout) => ({
            key: payout.id,
            title: formatMoney(payout.amount),
            description: [
              formatDateIn(payout.requestedAt, { timeZone, language }),
              t('askedBy', { name: payout.requestedByName }),
              t('account', { bank: payout.bankName, last4: payout.accountNumberLast4 }),
              payout.bankReference ? t('reference', { reference: payout.bankReference }) : '',
              payout.failureReason ?? '',
            ]
              .filter((part) => part !== '')
              .join(' · '),
            suffix: (
              <Chip color={STATUS_COLORS[payout.status]} size="sm" variant="soft">
                {t(`status.${payout.status}`)}
              </Chip>
            ),
            accessibilityLabel: t('cancelTitle', { amount: formatMoney(payout.amount) }),
            onPress:
              canTakeBack && payout.status === 'REQUESTED'
                ? () => {
                    onTakeBack(payout);
                  }
                : undefined,
          }))}
        />
      )}
    </Section>
  );
}
