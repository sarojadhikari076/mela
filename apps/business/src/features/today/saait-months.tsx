import type { ForwardBook, SaaitMonth } from '@mela/contracts';
import { slotsIn } from '@mela/contracts';
import { bsMonthTitle, inNepaliDigits } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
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
          <ListCard inset="leading" look="inset" key={title}>
            <ListRow
              leading={<IconTile name="calendar" />}
              title={
                month.known ? t('none', { month: title }) : t('unknown', { year: year(month.year) })
              }
              titleLines={2}
            />
          </ListCard>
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

/** A month's saait as a sentence, a bar of its slots by state, and a key of what is left. */
function SaaitMonthCard({ month, title }: SaaitMonthCardProps) {
  const t = useTranslations('today.saait');
  const { total } = month;
  const all = slotsIn(total);
  const rest = KEYED.filter(({ key }) => total[key] > 0);

  return (
    <Card className="gap-4 p-4">
      <View className="flex-row items-start gap-3">
        <IconTile name="sparkles" tone="warning" />
        <View className="flex-1 gap-0.5">
          <Text className="text-base font-semibold text-foreground">
            {t('title', { month: title })}
          </Text>
          <Text className="text-sm text-muted">
            {t('headline', { month: title, total: all, sold: total.sold })}
          </Text>
        </View>
      </View>
      {all > 0 && (
        <View
          accessibilityElementsHidden
          className="h-2.5 flex-row gap-0.5 overflow-hidden rounded-full"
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
