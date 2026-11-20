import { slotsIn, type ForwardBook } from '@mela/contracts';
import { bikramSambatMonth, formatMoney, inNepaliDigits } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Card } from 'heroui-native';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

type FigureProps = { label: string; value: string };

function Figure({ label, value }: FigureProps) {
  return (
    <Card accessible className="min-w-[45%] flex-1">
      <Card.Body className="gap-1">
        <Text className="text-sm text-muted">{label}</Text>
        <Text className="text-xl font-semibold text-foreground">{value}</Text>
      </Card.Body>
    </Card>
  );
}

type FiguresProps = { book: ForwardBook };

/** The week in numbers, as the dashboard's figures: the money from P1f's payments among them. */
export function Figures({ book }: FiguresProps) {
  const t = useTranslations('today.figures');
  const language = useLocale();
  const [month] = book.saait;
  const count = (value: number) => (language === 'ne' ? inNepaliDigits(value) : String(value));

  return (
    <View className="flex-row flex-wrap gap-3">
      <Figure label={t('functions')} value={count(book.functions.length)} />
      {month && (
        <Figure
          label={t('saaitSold', { month: bikramSambatMonth(month.month, language) })}
          value={t('saaitSoldValue', { sold: month.total.sold, total: slotsIn(month.total) })}
        />
      )}
      <Figure label={t('lapsing')} value={count(book.lapsing.count)} />
      <Figure label={t('advances')} value={formatMoney(book.money.heldAdvances)} />
      <Figure label={t('dueThisWeek')} value={formatMoney(book.money.dueThisWeek)} />
    </View>
  );
}
