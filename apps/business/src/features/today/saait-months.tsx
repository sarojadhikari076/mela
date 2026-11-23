import type { ForwardBook, SaaitMonth } from '@mela/contracts';
import { slotsIn } from '@mela/contracts';
import { bsMonthTitle, inNepaliDigits } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Notice } from '@mela/native/ui/notice';
import { Section } from '@mela/native/ui/section';
import { Card, cn } from 'heroui-native';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

type SaaitMonthsProps = { saait: ForwardBook['saait'] };

/**
 * This BS month's saait and the next one's: how many of their hall-and-shift slots are sold,
 * held and still free, the number an owner with a bank loan watches (doc 22). A month with no
 * saait days, or whose year's dates aren't entered, says so on a quiet row.
 */
export function SaaitMonths({ saait }: SaaitMonthsProps) {
  const t = useTranslations('today.saait');
  const language = useLocale();
  const year = (value: number) => (language === 'ne' ? inNepaliDigits(value) : String(value));

  return (
    <Section title={t('heading')}>
      {saait.map((month) => {
        const title = bsMonthTitle(month.year, month.month, language);

        if (month.known && month.days.length > 0) {
          return <SaaitMonthCard key={title} month={month} title={title} />;
        }

        return (
          <Notice
            icon="calendar"
            isQuiet
            key={title}
            title={
              month.known ? t('none', { month: title }) : t('unknown', { year: year(month.year) })
            }
          />
        );
      })}
    </Section>
  );
}

type SaaitMonthCardProps = { month: SaaitMonth; title: string };

/**
 * Each part of the bar and its key, in the order a slot moves through: sold, held, then the rest.
 * Sold has no key of its own, as the sentence above the bar says it.
 */
const PARTS = [
  { key: 'sold', fill: 'bg-success' },
  { key: 'held', fill: 'bg-warning' },
  { key: 'taken', fill: 'bg-muted' },
  { key: 'passed', fill: 'bg-foreground/15' },
  { key: 'free', fill: 'bg-default' },
] as const;

type Part = (typeof PARTS)[number];

/** The parts the key names: every one but sold. */
const KEYED = PARTS.filter((part): part is Exclude<Part, { key: 'sold' }> => part.key !== 'sold');

/**
 * A month's saait: its name and how many of its slots are sold at the end of the line, a bar of
 * its slots by state, and a key of what is left. The sentence a screen reader says is the label.
 */
function SaaitMonthCard({ month, title }: SaaitMonthCardProps) {
  const t = useTranslations('today.saait');
  const { total } = month;
  const all = slotsIn(total);
  const rest = KEYED.filter(({ key }) => total[key] > 0);

  return (
    <Card
      accessibilityLabel={t('headline', { month: title, total: all, sold: total.sold })}
      accessible
      className="gap-3 p-4"
    >
      <View className="flex-row items-baseline justify-between gap-3">
        <Text className="shrink text-base font-semibold text-foreground" numberOfLines={1}>
          {title}
        </Text>
        <Text className="text-sm text-muted tabular-nums">
          {t('soldOf', { sold: total.sold, total: all })}
        </Text>
      </View>
      {all > 0 && (
        <View
          accessibilityElementsHidden
          className="h-2 flex-row gap-0.5 overflow-hidden rounded-full"
          importantForAccessibility="no-hide-descendants"
        >
          {PARTS.map(({ key, fill }) =>
            total[key] > 0 ? (
              <View className={cn('h-full', fill)} key={key} style={{ flex: total[key] }} />
            ) : null,
          )}
        </View>
      )}
      {rest.length > 0 && (
        <View className="flex-row flex-wrap gap-x-4 gap-y-1.5">
          {rest.map(({ key, fill }) => (
            <View className="flex-row items-center gap-1.5" key={key}>
              <View className={cn('size-2 rounded-full', fill)} />
              <Text className="text-sm text-muted">{t(key, { count: total[key] })}</Text>
            </View>
          ))}
        </View>
      )}
    </Card>
  );
}
