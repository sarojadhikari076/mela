import type { EntertainmentTaxReport } from '@mela/contracts';
import {
  bikramSambatMonth,
  dateLeafIn,
  formatCount,
  formatMoney,
  LANGUAGE_LOCALES,
} from '@mela/i18n';
import { Text } from '@mela/native/text';
import { DateTile } from '@mela/native/ui/date-tile';
import { ErrorState } from '@mela/native/ui/empty-state';
import { Icon } from '@mela/native/ui/icon';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { StatsSkeleton } from '@mela/native/ui/skeletons';
import { HeadlineFigure, StatGroup } from '@mela/native/ui/stat';
import { Button, Description, Input, Label, TextField } from 'heroui-native';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';
import { EmptyLine, Section } from '../../shared/row-list';
import { RunningPage } from '../../shared/running-page';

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
  isRefreshing: boolean;
  onRefresh: () => void;
};

type TotalsProps = Pick<TaxScreenProps, 'isSharing' | 'onShare'> & {
  report: EntertainmentTaxReport;
};

/**
 * The tax due as the page's figure, at the rate used; the admissions kept and what they were
 * taxable at under it; and the report to share as a CSV.
 */
function Totals({ report, isSharing, onShare }: TotalsProps) {
  const t = useTranslations('finance.tax');
  const locale = LANGUAGE_LOCALES[useLocale() === 'ne' ? 'ne' : 'en'];
  const tax = formatMoney(report.total.tax);
  const note = t('rateNote', { rate: String(report.rateBp / 100) });

  return (
    <View className="gap-4">
      <HeadlineFigure
        accessibilityLabel={`${t('taxDue')}, ${tax}, ${note}`}
        footnote={note}
        label={t('taxDue')}
        value={tax}
      />
      <StatGroup
        items={[
          {
            accessibilityLabel: `${t('admissions')}, ${formatMoney(report.total.admissions)}`,
            label: t('admissions'),
            value: formatMoney(report.total.admissions),
          },
          {
            accessibilityLabel: `${t('tickets')}, ${formatCount(report.total.tickets, locale)}`,
            label: t('tickets'),
            value: formatCount(report.total.tickets, locale),
          },
        ]}
      />
      <Button isDisabled={isSharing} onPress={onShare} variant="secondary">
        <Icon name="share" size={16} tone="accent-soft-foreground" />
        <Button.Label>{t('share')}</Button.Label>
      </Button>
    </View>
  );
}

type LinesProps = { report: EntertainmentTaxReport };

/** Each event's admissions in the period, its day as a calendar leaf, and the tax on them. */
function Lines({ report }: LinesProps) {
  const t = useTranslations('finance.tax');
  const language = useLocale();

  return (
    <Section title={t('byEvent')}>
      {report.lines.length === 0 ? (
        <EmptyLine hint={t('empty.hint')} icon="event" title={t('empty.title')} />
      ) : (
        <ListCard inset="leading">
          {report.lines.map((line) => {
            // A Nepali return, so each day is read in Nepal's time, the default zone.
            const leaf = dateLeafIn(line.event.startsAt, { language });

            return (
              <ListRow
                key={line.event.id}
                leading={<DateTile day={leaf.day} month={leaf.month} />}
                subtitle={t('line', {
                  tickets: line.tickets,
                  admissions: formatMoney(line.admissions),
                })}
                title={line.event.name}
                value={formatMoney(line.tax)}
              />
            );
          })}
        </ListCard>
      )}
    </Section>
  );
}

type ReportPartProps = Pick<
  TaxScreenProps,
  'report' | 'failed' | 'onRetry' | 'isSharing' | 'onShare'
>;

/** The report for the month and rate chosen, its shape until it's read, or why not. */
function Report({ report, failed, onRetry, isSharing, onShare }: ReportPartProps) {
  const t = useTranslations('finance.tax');

  if (!report) {
    return failed ? (
      <ErrorState isInline onRetry={onRetry} retry={t('retry')} title={t('failed')} />
    ) : (
      <StatsSkeleton />
    );
  }

  return (
    <>
      <Totals isSharing={isSharing} onShare={onShare} report={report} />
      <Lines report={report} />
    </>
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

  return (
    <RunningPage
      failed={false}
      isLoaded
      isRefreshing={props.isRefreshing}
      onRefresh={props.onRefresh}
      onRetry={props.onRetry}
      words={{ failed: t('failed'), retry: t('retry') }}
    >
      <View className="gap-5">
        <Text className="text-sm text-muted">{t('description')}</Text>
        <Choice
          isLabelShown
          isOpenEnded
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
      </View>
      <Report
        failed={props.failed}
        isSharing={props.isSharing}
        onRetry={props.onRetry}
        onShare={props.onShare}
        report={props.report}
      />
    </RunningPage>
  );
}
