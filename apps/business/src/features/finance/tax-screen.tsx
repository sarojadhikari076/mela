import type { EntertainmentTaxReport } from '@mela/contracts';
import { bikramSambatMonth, formatCount, formatMoney } from '@mela/i18n';
import { BELOW_HEADER, Screen } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import {
  Button,
  Card,
  Description,
  Input,
  Label,
  Separator,
  Spinner,
  TextField,
} from 'heroui-native';
import { Fragment } from 'react';
import { ScrollView, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';
import { EmptyLine, Section } from '../../shared/row-list';

import type { TaxPeriod } from './tax-periods';

export type TaxScreenProps = {
  periods: readonly TaxPeriod[];
  period: string;
  onPeriod: (key: string) => void;
  /** The rate as typed, in percent; empty for the platform's own (5%, decision 469). */
  rate: string;
  onRate: (rate: string) => void;
  isRateValid: boolean;
  /** Undefined until the API has answered. */
  report: EntertainmentTaxReport | undefined;
  failed: boolean;
  onRetry: () => void;
  isSharing: boolean;
  onShare: () => void;
};

type TotalsProps = { report: EntertainmentTaxReport };

/** The period's admissions kept, what they were taxable at, and the tax due, at the rate used. */
function Totals({ report }: TotalsProps) {
  const t = useTranslations('finance.tax');
  const rate = String(report.rateBp / 100);

  return (
    <Card>
      <Card.Body className="gap-2">
        <View accessible className="gap-0.5">
          <Text className="text-sm text-muted">{t('taxDue')}</Text>
          <Text className="text-3xl font-semibold text-foreground tabular-nums">
            {formatMoney(report.total.tax)}
          </Text>
        </View>
        <View accessible className="flex-row justify-between gap-3">
          <Text className="flex-1 text-base text-foreground">{t('admissions')}</Text>
          <Text className="text-base text-foreground tabular-nums">
            {formatMoney(report.total.admissions)}
          </Text>
        </View>
        <View accessible className="flex-row justify-between gap-3">
          <Text className="flex-1 text-base text-foreground">{t('tickets')}</Text>
          <Text className="text-base text-foreground tabular-nums">
            {formatCount(report.total.tickets)}
          </Text>
        </View>
        <Text className="text-sm text-muted">{t('rateNote', { rate })}</Text>
      </Card.Body>
    </Card>
  );
}

type LinesProps = { report: EntertainmentTaxReport };

/** Each event's admissions in the period, and the tax on them. */
function Lines({ report }: LinesProps) {
  const t = useTranslations('finance.tax');

  return (
    <Section title={t('byEvent')}>
      {report.lines.length === 0 ? (
        <EmptyLine hint={t('empty.hint')} title={t('empty.title')} />
      ) : (
        <Card>
          <Card.Body className="gap-2">
            {report.lines.map((line, index) => (
              <Fragment key={line.event.id}>
                {index > 0 && <Separator />}
                <View accessible className="gap-0.5 py-1">
                  <View className="flex-row justify-between gap-3">
                    <Text className="flex-1 text-base text-foreground">{line.event.name}</Text>
                    <Text className="text-base font-medium text-foreground tabular-nums">
                      {formatMoney(line.tax)}
                    </Text>
                  </View>
                  <Text className="text-sm text-muted tabular-nums">
                    {t('line', { tickets: line.tickets, admissions: formatMoney(line.admissions) })}
                  </Text>
                </View>
              </Fragment>
            ))}
          </Card.Body>
        </Card>
      )}
    </Section>
  );
}

/**
 * Nepal's entertainment tax (decision 469), the dashboard's report on a phone: what a Nepali
 * month's admissions owe the municipality, event by event, the tickets kept at their price after
 * discounts and without VAT or Mela's fees, at a rate the organiser can change until their
 * accountant has confirmed theirs. The report goes to the share sheet as a CSV.
 */
export function TaxScreen(props: TaxScreenProps) {
  const t = useTranslations('finance.tax');
  const language = useLocale() === 'ne' ? 'ne' : 'en';
  const { report } = props;

  return (
    <Screen edges={BELOW_HEADER}>
      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentContainerClassName="gap-6 p-6"
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
      >
        <Text className="text-base text-muted">{t('description')}</Text>
        <Choice
          isLabelShown
          label={t('period')}
          onChange={props.onPeriod}
          options={props.periods.map((period) => ({
            value: period.key,
            label: `${bikramSambatMonth(period.month, language)} ${String(period.year)}`,
          }))}
          value={props.period}
        />
        <TextField isInvalid={!props.isRateValid}>
          <Label>{t('rate')}</Label>
          <Input
            accessibilityLabel={t('rate')}
            autoComplete="off"
            keyboardType="decimal-pad"
            onChangeText={props.onRate}
            placeholder="5"
            value={props.rate}
          />
          <Description>{props.isRateValid ? t('rateHint') : t('badRate')}</Description>
        </TextField>
        {report ? (
          <>
            <Totals report={report} />
            <Button isDisabled={props.isSharing} onPress={props.onShare} variant="secondary">
              {t('share')}
            </Button>
            <Lines report={report} />
          </>
        ) : props.failed ? (
          <View className="gap-3">
            <Text className="text-base text-foreground">{t('failed')}</Text>
            <Button className="self-start" onPress={props.onRetry} variant="secondary">
              {t('retry')}
            </Button>
          </View>
        ) : (
          <Spinner />
        )}
      </ScrollView>
    </Screen>
  );
}
