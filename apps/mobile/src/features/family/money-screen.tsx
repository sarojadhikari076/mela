import type { FamilyBooking, FamilyMoney, FamilyReceipt } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { FamilyHeader } from '../../shared/family/family-header';
import { useFunctionWords } from '../../shared/family/function-words';
import { PageScroll } from '../../shared/page-frame';

import { MoneyCard } from './family-sections';

type ScheduleProps = { money: FamilyMoney };

/** Each stage by its Bikram Sambat day and payer, paid or with what it still owes. */
function Schedule({ money }: ScheduleProps) {
  const t = useTranslations('family.money');
  const words = useFunctionWords();

  if (money.instalments.length === 0) {
    return null;
  }

  return (
    <Section title={t('schedule')}>
      <ListCard inset="leading" look="inset">
        {money.instalments.map((instalment) => {
          const isPaid = instalment.dueMinor === 0;

          return (
            <ListRow
              key={`${instalment.stage}-${instalment.dueOn}-${instalment.payer}`}
              leading={
                <IconTile
                  name={isPaid ? 'checkCircle' : 'calendar'}
                  tone={isPaid ? 'success' : instalment.overdue ? 'danger' : 'neutral'}
                />
              }
              subtitle={`${words.bs(instalment.dueOn)} · ${instalment.payer}`}
              subtitleLines={2}
              title={t(`stage.${instalment.stage}`)}
              value={isPaid ? t('paidUp') : words.money(instalment.dueMinor, money.currency)}
              // Part paid: what the stage was, under what it still owes.
              valueDetail={
                isPaid || instalment.paidMinor === 0
                  ? undefined
                  : t('ofAmount', { amount: words.money(instalment.amountMinor, money.currency) })
              }
              valueTone={isPaid ? 'success' : instalment.overdue ? 'danger' : 'foreground'}
            />
          );
        })}
      </ListCard>
    </Section>
  );
}

type ReceiptsProps = {
  money: FamilyMoney;
  onOpenReceipt: (receipt: FamilyReceipt) => void;
};

/** Every receipt the venue issued, the newest first, each opening the receipt itself (725). */
function Receipts({ money, onOpenReceipt }: ReceiptsProps) {
  const t = useTranslations('family.money');
  const words = useFunctionWords();

  return (
    <Section footer={t('receiptsNote')} title={t('receipts')}>
      {money.receipts.length === 0 ? (
        <Text className="text-base text-muted">{t('noReceipts')}</Text>
      ) : (
        <ListCard inset="leading" look="inset">
          {money.receipts.map((receipt) => (
            <ListRow
              key={receipt.id}
              leading={<IconTile name="receipt" tone={receipt.voided ? 'danger' : 'neutral'} />}
              onPress={() => {
                onOpenReceipt(receipt);
              }}
              pressOpens="page"
              subtitle={`${words.dayOf(receipt.issuedAt)} · ${t(`method.${receipt.method}`)} · ${receipt.payer}`}
              subtitleLines={2}
              accessibilityLabel={t('receipt', { number: receipt.number })}
              // The receipt's icon says what it is, so its number alone fits beside the amount.
              title={receipt.number}
              value={
                receipt.voided ? t('voided') : words.money(receipt.amountMinor, money.currency)
              }
              valueTone={receipt.voided ? 'danger' : 'foreground'}
            />
          ))}
        </ListCard>
      )}
    </Section>
  );
}

export type MoneyScreenProps = {
  booking: FamilyBooking & { money: FamilyMoney };
  onOpenReceipt: (receipt: FamilyReceipt) => void;
};

/**
 * What the family has agreed, paid and still owes (doc 22's P2a): the summary, each stage of the
 * schedule by its Bikram Sambat day, and every receipt, each a tap from the receipt as the venue
 * issued it. Never the cashiers' names or a void's reason, which are the venue's own accounts.
 */
export function MoneyScreen({ booking, onOpenReceipt }: MoneyScreenProps) {
  const t = useTranslations('family.money');

  return (
    <PageScroll>
      <FamilyHeader booking={booking} eyebrow={t('title')} />
      <View>
        <MoneyCard money={booking.money} />
      </View>
      <Schedule money={booking.money} />
      <Receipts money={booking.money} onOpenReceipt={onOpenReceipt} />
    </PageScroll>
  );
}
