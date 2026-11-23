import type { ForwardBook } from '@mela/contracts';
import { formatMoney, inNepaliDigits } from '@mela/i18n';
import { Section } from '@mela/native/ui/section';
import { StatGroup } from '@mela/native/ui/stat';
import { useLocale, useTranslations } from 'use-intl';

type FiguresProps = { book: ForwardBook };

/**
 * The week in numbers, as the dashboard's figures, on one card two by two (decision 1015): the
 * functions and the holds ending, then the money from P1f's payments. The month's saait has its own
 * section under the functions.
 */
export function Figures({ book }: FiguresProps) {
  const t = useTranslations('today.figures');
  const range = useTranslations('functions.range');
  const language = useLocale();
  const count = (value: number) => (language === 'ne' ? inNepaliDigits(value) : String(value));
  const figures = [
    { icon: 'function', label: t('functions'), value: count(book.functions.length) },
    { icon: 'hold', label: t('lapsing'), value: count(book.lapsing.count) },
    { icon: 'money', label: t('advances'), value: formatMoney(book.money.heldAdvances) },
    { icon: 'clock', label: t('dueThisWeek'), value: formatMoney(book.money.dueThisWeek) },
  ] as const;

  return (
    <Section title={range('week')}>
      <StatGroup
        items={figures.map((figure) => ({
          ...figure,
          accessibilityLabel: `${figure.label}, ${figure.value}`,
        }))}
      />
    </Section>
  );
}
