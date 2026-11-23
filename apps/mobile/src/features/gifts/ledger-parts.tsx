import type { EarlierGift, GiftEntry, GiftLedger } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { Card, cn, PressableFeedback } from 'heroui-native';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { useFunctionWords } from '../../shared/family/function-words';

type TotalsProps = { ledger: GiftLedger };

/** The total, then cash and QR side by side, then how many households and what else (moment 5). */
export function LedgerTotals({ ledger }: TotalsProps) {
  const t = useTranslations('gifts.ledger');
  const words = useFunctionWords();
  const money = (amountMinor: number) => words.money(amountMinor, ledger.currency);
  const { totals } = ledger;

  return (
    <Card className="gap-4 p-4">
      <View className="gap-1">
        <Text className="text-sm font-medium text-muted">{t('total')}</Text>
        <Text
          adjustsFontSizeToFit
          className="text-[32px] font-bold text-foreground tabular-nums"
          numberOfLines={1}
        >
          {money(totals.totalMinor)}
        </Text>
      </View>
      <View className="flex-row gap-3">
        {[
          { label: t('cash'), value: totals.cashMinor },
          { label: t('qr'), value: totals.qrMinor },
        ].map(({ label, value }) => (
          <View
            key={label}
            className="flex-1 gap-0.5 rounded-2xl bg-default p-3"
            style={{ borderCurve: 'continuous' }}
          >
            <Text className="text-sm text-muted">{label}</Text>
            <Text
              adjustsFontSizeToFit
              className="text-lg font-semibold text-foreground tabular-nums"
              numberOfLines={1}
            >
              {money(value)}
            </Text>
          </View>
        ))}
      </View>
      <Text className="text-sm text-muted">
        {t('counts', { households: totals.households, goods: totals.goods, struck: totals.struck })}
      </Text>
    </Card>
  );
}

/** Which sentence says an earlier gift: one the family gave, or one received, dated or not. */
const earlierKey = ({ kind, on }: EarlierGift) => {
  if (kind === 'GIVEN') {
    return 'weGave';
  }

  return on === null ? 'theyGaveUndated' : 'theyGave';
};

/** One earlier gift between the family and a household, in the page's words (decision 956). */
function useEarlierLine(currency: string) {
  const t = useTranslations('gifts.ledger');
  const methods = useTranslations('gifts.form.methods');
  const occasions = useTranslations('family.occasion');
  const words = useFunctionWords();

  return (gift: EarlierGift) =>
    t(earlierKey(gift), {
      what:
        gift.amountMinor === null
          ? (gift.note ?? methods('GOODS'))
          : words.money(gift.amountMinor, currency),
      when: gift.on === null ? '' : words.bs(gift.on),
      occasion: occasions(gift.occasion ?? 'OTHER'),
    });
}

type EntryProps = { entry: GiftEntry; currency: string; onOpen: () => void };

/**
 * One household's gift as the ledger reads it: who gave, how, when and by whose hand, the amount,
 * struck through once struck out, and for the host what this household gave before and what the
 * family gave them, matched by the name as written (decision 956).
 */
export function LedgerEntry({ entry, currency, onOpen }: EntryProps) {
  const t = useTranslations('gifts');
  const words = useFunctionWords();
  const earlierLine = useEarlierLine(currency);
  const struck = entry.struck ? 'line-through opacity-60' : '';

  return (
    <PressableFeedback
      accessibilityHint={entry.struck ? undefined : t('ledger.actions', { giver: entry.giver })}
      accessibilityRole="button"
      className="gap-2 px-5 py-3"
      isDisabled={entry.struck}
      onPress={onOpen}
    >
      <View className="flex-row items-start gap-3">
        <View className="flex-1 gap-0.5">
          <Text className={cn('text-base font-medium text-foreground', struck)}>{entry.giver}</Text>
          <Text className="text-sm text-muted">
            {`${t(`form.methods.${entry.method}`)} · ${words.dayOf(entry.writtenAt)}, ${words.timeOf(entry.writtenAt)} · ${entry.writer ?? t('ledger.host')}`}
          </Text>
          {entry.note !== null && <Text className="text-sm text-foreground">{entry.note}</Text>}
        </View>
        <View className="items-end gap-1">
          <Text className={cn('text-base font-semibold text-foreground tabular-nums', struck)}>
            {entry.amountMinor === null
              ? t('ledger.inKind')
              : words.money(entry.amountMinor, currency)}
          </Text>
          {entry.struck && <Text className="text-xs text-muted">{t('table.struck')}</Text>}
        </View>
      </View>
      {entry.earlier !== null && entry.earlier.length > 0 && (
        <View
          accessibilityLabel={t('ledger.earlier')}
          className="gap-1 rounded-xl bg-default px-3 py-2"
        >
          {entry.earlier.map((gift, index) => (
            // Earlier gifts have no ids of their own; their order is fixed, newest first.
            <Text key={index} className="text-sm text-foreground">
              {earlierLine(gift)}
            </Text>
          ))}
        </View>
      )}
    </PressableFeedback>
  );
}
