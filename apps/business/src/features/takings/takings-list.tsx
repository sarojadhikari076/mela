import { PAYMENT_METHODS, type TakingsView } from '@mela/contracts';
import { adDay, bsDate, formatMoney, type TakingsRange } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { EmptyState } from '@mela/native/ui/empty-state';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { StatCard } from '@mela/native/ui/stat';
import { Chip } from 'heroui-native';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { InitialsAvatar } from '../../shared/initials-avatar';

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
 * cashier added up as the headline figure, by way of paying, with what still waits to be seen;
 * then what each one saw arrive, to count against the till and the account.
 */
export function TakingsList({ takings, range }: TakingsListProps) {
  const t = useTranslations('money');
  const language = useLocale();
  const period =
    takings.from === takings.to
      ? `${bsDate(takings.from, language)} (${adDay(takings.from, language)})`
      : `${bsDate(takings.from, language)} – ${bsDate(takings.to, language)}`;
  const total = formatMoney({
    amountMinor: takings.total.confirmedMinor,
    currency: takings.currency,
  });
  const ways = waysOf(takings.total, takings.currency, t);

  return (
    <View className="gap-3">
      <Text className="text-sm font-medium text-muted">{period}</Text>
      {takings.cashiers.length === 0 ? (
        <EmptyState icon="cash" isFramed title={t(`page.empty.${range}`)} />
      ) : (
        <>
          <StatCard
            accessibilityLabel={`${t('page.allCashiers')}, ${total}`}
            footnote={ways === '' ? undefined : ways}
            icon="money"
            isHero
            label={t('page.allCashiers')}
            value={total}
          >
            <Waiting currency={takings.currency} takings={takings.total} />
          </StatCard>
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
        </>
      )}
    </View>
  );
}

type WaitingProps = { takings: Takings; currency: string };

/** What a cashier recorded but hasn't yet seen arrive, on an amber chip; nothing if none. */
function Waiting({ takings, currency }: WaitingProps) {
  const t = useTranslations('money.page');

  if (takings.waitingCount === 0) {
    return null;
  }

  return (
    <View className="flex-row">
      <Chip color="warning" size="sm" variant="soft">
        {`${t('waiting')} ${formatMoney({ amountMinor: takings.waitingMinor, currency })}`}
      </Chip>
    </View>
  );
}

type CashierLineProps = { name: string; takings: Takings; currency: string };

/** One cashier: what they saw arrive, each way of paying used, and what waits to be seen. */
function CashierLine({ name, takings, currency }: CashierLineProps) {
  const t = useTranslations('money');
  const ways = waysOf(takings, currency, t);

  return (
    <ListRow
      leading={<InitialsAvatar name={name} size="sm" />}
      subtitle={ways === '' ? undefined : ways}
      subtitleLines={2}
      title={name}
      trailing={<Waiting currency={currency} takings={takings} />}
      value={formatMoney({ amountMinor: takings.confirmedMinor, currency })}
    />
  );
}
