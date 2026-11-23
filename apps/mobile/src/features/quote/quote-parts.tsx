import type { PublicQuote } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { SumLine } from '@mela/native/ui/sum-line';
import { Card, Separator } from 'heroui-native';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { useFunctionWords } from '../../shared/family/function-words';

type QuotePartProps = { quote: PublicQuote };

/** The day in Bikram Sambat with its AD day, and the hall and shift with their times. */
export function QuoteWhen({ quote }: QuotePartProps) {
  const words = useFunctionWords();

  return (
    <ListCard inset="leading" look="inset">
      <ListRow
        leading={<IconTile name="calendar" />}
        subtitle={words.ad(quote.date)}
        title={words.bs(quote.date)}
      />
      <ListRow
        leading={<IconTile name="hall" />}
        subtitle={`${quote.shiftName} · ${words.shift(quote.startMinute, quote.endMinute)}`}
        title={quote.hallName}
      />
    </ListCard>
  );
}

/**
 * Every line of the quote, then one all-in total with the VAT inside it (rule 7 in doc 00): what
 * the family pays is the figure they see, with nothing added on top.
 */
export function QuoteLines({ quote }: QuotePartProps) {
  const t = useTranslations('quote');
  const words = useFunctionWords();
  const price = (amountMinor: number) => words.money(amountMinor, quote.currency);

  return (
    <Card accessibilityLabel={t('linesLabel')} className="gap-3 p-4">
      {quote.lines.map((line, index) => (
        // A quote's lines have no ids; their order is the venue's, fixed for this quote.
        <View key={index} className="gap-0.5">
          <SumLine
            label={line.kind === 'DISCOUNT' ? t('discount') : line.name}
            value={price(line.amountMinor)}
          />
          {line.quantity > 1 && (
            <Text className="text-xs text-muted">
              {t('each', {
                quantity: words.digits(String(line.quantity)),
                unit: price(line.unitMinor),
              })}
            </Text>
          )}
        </View>
      ))}
      <Separator />
      <View className="flex-row items-baseline justify-between gap-3">
        <Text className="text-base font-semibold text-foreground">{t('total')}</Text>
        <Text
          adjustsFontSizeToFit
          className="text-2xl font-semibold text-foreground tabular-nums"
          numberOfLines={1}
        >
          {price(quote.totalMinor)}
        </Text>
      </View>
      <Text className="text-xs text-muted">
        {quote.vatRateBp > 0 ? t('vatInside', { vat: price(quote.vatMinor) }) : t('allIn')}
      </Text>
    </Card>
  );
}

/** The advance that confirms the booking, when the balance falls due, and the venue's own terms. */
export function QuoteTerms({ quote }: QuotePartProps) {
  const t = useTranslations('quote');
  const words = useFunctionWords();

  return (
    <View className="gap-1.5">
      <Text className="text-base font-semibold text-foreground">
        {t('advance', { advance: words.money(quote.advanceMinor, quote.currency) })}
      </Text>
      <Text className="text-sm text-muted">
        {t('balanceDue', { days: quote.terms.balanceDueDays })}
      </Text>
      {quote.terms.notes !== '' && <Text className="text-sm text-muted">{quote.terms.notes}</Text>}
    </View>
  );
}
