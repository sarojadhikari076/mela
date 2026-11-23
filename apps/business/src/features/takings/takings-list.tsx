import { PAYMENT_METHODS, type TakingsView } from '@mela/contracts';
import {
  adDay,
  bikramSambatOfDate,
  bsDate,
  formatMoney,
  inNepaliDigits,
  type TakingsRange,
} from '@mela/i18n';
import { Text } from '@mela/native/text';
import { EmptyState } from '@mela/native/ui/empty-state';
import { InitialsAvatar } from '@mela/native/ui/initials-avatar';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { HeadlineFigure } from '@mela/native/ui/stat';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

type Takings = TakingsView['total'];

type TakingsListProps = { takings: TakingsView; range: TakingsRange };

type MoneyWords = ReturnType<typeof useTranslations<'money'>>;

/** "Cash Rs 5,00,706 · QR Rs 2,25,804": each way of paying used, and how much came that way. */
function waysOf(takings: Takings, currency: string, t: MoneyWords): string {
  return PAYMENT_METHODS.filter((method) => takings.byMethod[method] > 0)
    .map(
      (method) =>
        `${t(`method.${method}`)} ${formatMoney({ amountMinor: takings.byMethod[method], currency })}`,
    )
    .join(' · ');
}

/**
 * Takings by cashier over a day, a week or a month (decisions 724, 825, 999 and 1015): every
 * cashier added up as the page's headline figure, Rs 0 on a quiet day too, with the period over
 * it and the ways of paying under it, and what still waits to be seen in amber; then what each
 * one saw arrive, to count against the till and the account.
 */
export function TakingsList({ takings, range }: TakingsListProps) {
  const t = useTranslations('money');
  const language = useLocale();
  const period = periodWords(takings.from, takings.to, language === 'ne' ? 'ne' : 'en');
  const total = formatMoney({
    amountMinor: takings.total.confirmedMinor,
    currency: takings.currency,
  });
  const ways = waysOf(takings.total, takings.currency, t);
  const waiting = waitingWords(takings.total, takings.currency, t);

  return (
    <>
      <View className="gap-1">
        <HeadlineFigure
          accessibilityLabel={`${t('page.allCashiers')}, ${period}, ${total}`}
          footnote={ways === '' ? undefined : ways}
          label={period}
          value={total}
        />
        {waiting !== null && <Text className="text-sm text-warning">{waiting}</Text>}
      </View>
      <Section title={t('page.byCashier')}>
        {takings.cashiers.length === 0 ? (
          <EmptyState icon="cash" isInline title={t(`page.empty.${range}`)} />
        ) : (
          <ListCard inset="leading">
            {takings.cashiers.map((cashier) => (
              <CashierLine
                currency={takings.currency}
                key={cashier.cashierId}
                name={cashier.cashierName}
                takings={cashier}
              />
            ))}
          </ListCard>
        )}
      </Section>
    </>
  );
}

/** "Waiting Rs 1,00,000": what was recorded but not yet seen to arrive, or null if none. */
function waitingWords({ waitingCount, waitingMinor }: Takings, currency: string, t: MoneyWords) {
  return waitingCount === 0
    ? null
    : `${t('page.waiting')} ${formatMoney({ amountMinor: waitingMinor, currency })}`;
}

/**
 * The days counted: "7 Mangsir 2083 (Mon 23 Nov)" for one, "1–7 Mangsir 2083" within a month,
 * and both dates in full across two.
 */
function periodWords(from: string, to: string, language: 'en' | 'ne'): string {
  if (from === to) {
    return `${bsDate(from, language)} (${adDay(from, language)})`;
  }

  const start = bikramSambatOfDate(from);
  const end = bikramSambatOfDate(to);

  if (start && end && start.year === end.year && start.month === end.month) {
    const digits = (value: number) => (language === 'ne' ? inNepaliDigits(value) : String(value));

    return `${digits(start.day)}–${bsDate(to, language)}`;
  }

  return `${bsDate(from, language)} – ${bsDate(to, language)}`;
}

type CashierLineProps = { name: string; takings: Takings; currency: string };

/**
 * One cashier: what they saw arrive at the end, and under their name what still waits to be seen,
 * in amber, then each way of paying used.
 */
function CashierLine({ name, takings, currency }: CashierLineProps) {
  const t = useTranslations('money');
  const waiting = waitingWords(takings, currency, t);
  const ways = waysOf(takings, currency, t);

  return (
    <ListRow
      leading={<InitialsAvatar name={name} size="sm" />}
      subtitle={[waiting, ways].filter((part) => part !== null && part !== '').join(' · ')}
      subtitleTone={waiting === null ? 'muted' : 'warning'}
      title={name}
      value={formatMoney({ amountMinor: takings.confirmedMinor, currency })}
    />
  );
}
