import type { ForwardBook, SaaitMonth } from '@mela/contracts';
import { slotsIn } from '@mela/contracts';
import { bsMonthTitle, inNepaliDigits } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Card } from 'heroui-native';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

type SaaitMonthsProps = { saait: ForwardBook['saait'] };

/**
 * This BS month's saait and the next one's: how many of their hall-and-shift slots are sold,
 * held and still free, the number an owner with a bank loan watches (doc 22). A month with no
 * saait days, or whose year's dates aren't entered, says so in a line.
 */
export function SaaitMonths({ saait }: SaaitMonthsProps) {
  const t = useTranslations('today.saait');
  const language = useLocale();
  const year = (value: number) => (language === 'ne' ? inNepaliDigits(value) : String(value));

  return (
    <View className="gap-3">
      <Text accessibilityRole="header" className="text-lg font-semibold text-foreground">
        {t('heading')}
      </Text>
      {saait.map((month) => {
        const title = bsMonthTitle(month.year, month.month, language);

        if (!month.known) {
          return (
            <Text key={title} className="text-sm text-muted">
              {t('unknown', { year: year(month.year) })}
            </Text>
          );
        }

        return month.days.length === 0 ? (
          <Text key={title} className="text-sm text-muted">
            {t('none', { month: title })}
          </Text>
        ) : (
          <SaaitMonthCard key={title} month={month} title={title} />
        );
      })}
    </View>
  );
}

type SaaitMonthCardProps = { month: SaaitMonth; title: string };

/** Each part of the bar, in the order a slot moves through: sold, held, then the rest. */
const PARTS = [
  { key: 'sold', className: 'bg-success' },
  { key: 'held', className: 'bg-warning' },
  { key: 'taken', className: 'bg-muted' },
  { key: 'passed', className: 'bg-default' },
] as const;

function SaaitMonthCard({ month, title }: SaaitMonthCardProps) {
  const t = useTranslations('today.saait');
  const { total } = month;
  const all = slotsIn(total);
  const rest = (['held', 'free', 'taken', 'passed'] as const).filter((key) => total[key] > 0);

  return (
    <Card>
      <Card.Body className="gap-3">
        <Text className="font-medium text-foreground">{t('title', { month: title })}</Text>
        <Text className="text-sm text-foreground">
          {t('headline', { month: title, total: all, sold: total.sold })}
        </Text>
        {all > 0 && (
          <View
            accessibilityElementsHidden
            className="h-2 flex-row overflow-hidden rounded-full bg-surface-secondary"
            importantForAccessibility="no-hide-descendants"
          >
            {PARTS.map(({ key, className }) =>
              total[key] > 0 ? (
                <View key={key} className={className} style={{ flex: total[key] }} />
              ) : null,
            )}
            {total.free > 0 && <View style={{ flex: total.free }} />}
          </View>
        )}
        {rest.length > 0 && (
          <Text className="text-sm text-muted">
            {rest.map((key) => t(key, { count: total[key] })).join(' · ')}
          </Text>
        )}
      </Card.Body>
    </Card>
  );
}
