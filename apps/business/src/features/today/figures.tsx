import { slotsIn, type ForwardBook, type SaaitMonth } from '@mela/contracts';
import { bikramSambatMonth, formatMoney, inNepaliDigits } from '@mela/i18n';
import type { IconName } from '@mela/native/ui/icon';
import { ProgressBar } from '@mela/native/ui/progress-bar';
import { Section } from '@mela/native/ui/section';
import { StatCard } from '@mela/native/ui/stat';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

type FigureProps = { label: string; value: string; icon: IconName };

/** One of the week's figures, as a card two to a row: its icon and label, the value under it. */
function Figure({ label, value, icon }: FigureProps) {
  return (
    <StatCard accessibilityLabel={`${label}, ${value}`} icon={icon} label={label} value={value} />
  );
}

type SaaitFigureProps = { month: SaaitMonth };

/** This month's saait sold, with how far through its slots that is drawn under it. */
function SaaitFigure({ month }: SaaitFigureProps) {
  const t = useTranslations('today.figures');
  const language = useLocale();
  const total = slotsIn(month.total);
  const label = t('saaitSold', { month: bikramSambatMonth(month.month, language) });
  const value = t('saaitSoldValue', { sold: month.total.sold, total });

  return (
    <StatCard accessibilityLabel={`${label}, ${value}`} icon="sparkles" label={label} value={value}>
      {total > 0 && (
        <ProgressBar
          accessibilityLabel={`${label}, ${value}`}
          tone="success"
          value={month.total.sold / total}
        />
      )}
    </StatCard>
  );
}

type FiguresProps = { book: ForwardBook };

/**
 * The week in numbers, as the dashboard's figures, two to a row: the functions and holds ending,
 * the money from P1f's payments, then this month's saait sold across the row with its bar.
 */
export function Figures({ book }: FiguresProps) {
  const t = useTranslations('today.figures');
  const range = useTranslations('functions.range');
  const language = useLocale();
  const [month] = book.saait;
  const count = (value: number) => (language === 'ne' ? inNepaliDigits(value) : String(value));

  return (
    <Section title={range('week')}>
      <View className="flex-row flex-wrap gap-3">
        <Figure icon="function" label={t('functions')} value={count(book.functions.length)} />
        <Figure icon="hold" label={t('lapsing')} value={count(book.lapsing.count)} />
        <Figure icon="money" label={t('advances')} value={formatMoney(book.money.heldAdvances)} />
        <Figure icon="clock" label={t('dueThisWeek')} value={formatMoney(book.money.dueThisWeek)} />
        {month && <SaaitFigure month={month} />}
      </View>
    </Section>
  );
}
