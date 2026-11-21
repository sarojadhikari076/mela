import { PAYMENT_METHODS, type TakingsView } from '@mela/contracts';
import { adDay, bsDate, formatMoney, type TakingsRange } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Card, Chip, Separator } from 'heroui-native';
import { Fragment } from 'react';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

type Takings = TakingsView['total'];

type TakingsListProps = { takings: TakingsView; range: TakingsRange };

/**
 * Takings by cashier over a day, a week or a month (decisions 724 and 825; decision 999): what
 * each one saw arrive, by way of paying, and what is still waiting to be seen; every cashier added
 * up at the end, to count against the till and the account.
 */
export function TakingsList({ takings, range }: TakingsListProps) {
  const t = useTranslations('money.page');
  const language = useLocale();
  const period =
    takings.from === takings.to
      ? `${bsDate(takings.from, language)} (${adDay(takings.from, language)})`
      : `${bsDate(takings.from, language)} – ${bsDate(takings.to, language)}`;

  return (
    <View className="gap-3">
      <Text className="text-sm text-muted">{period}</Text>
      {takings.cashiers.length === 0 ? (
        <Card>
          <Card.Body>
            <Text className="text-sm text-muted">{t(`empty.${range}`)}</Text>
          </Card.Body>
        </Card>
      ) : (
        <Card className="py-1">
          <Card.Body>
            {takings.cashiers.map((cashier) => (
              <Fragment key={cashier.cashierId}>
                <CashierLine
                  currency={takings.currency}
                  name={cashier.cashierName}
                  takings={cashier}
                />
                <Separator />
              </Fragment>
            ))}
            <CashierLine
              currency={takings.currency}
              isTotal
              name={t('allCashiers')}
              takings={takings.total}
            />
          </Card.Body>
        </Card>
      )}
    </View>
  );
}

type CashierLineProps = { name: string; takings: Takings; currency: string; isTotal?: boolean };

/** One cashier: what they saw arrive, each way of paying used, and what waits to be seen. */
function CashierLine({ name, takings, currency, isTotal = false }: CashierLineProps) {
  const t = useTranslations('money');
  const amount = (amountMinor: number) => formatMoney({ amountMinor, currency });
  const ways = PAYMENT_METHODS.filter((method) => takings.byMethod[method] > 0)
    .map((method) => `${t(`method.${method}`)} ${amount(takings.byMethod[method])}`)
    .join(' · ');
  const weight = isTotal ? 'font-bold' : 'font-semibold';

  return (
    <View className="gap-1 py-2.5">
      <View className="flex-row items-baseline justify-between gap-3">
        <Text className={`flex-1 text-base ${weight} text-foreground`} numberOfLines={1}>
          {name}
        </Text>
        <Text className={`text-base tabular-nums ${weight} text-foreground`}>
          {amount(takings.confirmedMinor)}
        </Text>
      </View>
      {ways !== '' && <Text className="text-sm text-muted">{ways}</Text>}
      {takings.waitingCount > 0 && (
        <Chip className="self-start" color="warning" size="sm" variant="soft">
          {`${t('page.waiting')} ${amount(takings.waitingMinor)}`}
        </Chip>
      )}
    </View>
  );
}
