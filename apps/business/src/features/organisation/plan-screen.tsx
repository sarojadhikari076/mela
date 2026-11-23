import type { CurrencyCode, OrganizationPlan } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { ErrorState } from '@mela/native/ui/empty-state';
import { ProgressBar } from '@mela/native/ui/progress-bar';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { SettingsPage } from '@mela/native/ui/settings-page';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { money } from '@mela/pricing';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

export type PlanScreenProps = {
  /** Undefined while read. */
  plan: OrganizationPlan | undefined;
  currency: CurrencyCode;
  failed: boolean;
  onRetry: () => void;
};

/** Limits counted afresh each day, which say when they reset. */
const DAILY = new Set(['guestEmailsPerDay', 'smsPerDay', 'textsToOneNumberPerDay']);

/** Past this share of a limit, its bar turns amber; at it, red; below, green, as red here means a problem. */
const NEARLY = 0.8;

/** The words sit inside a sentence elsewhere, so a heading starts them with a capital. */
const asHeading = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

type Limit = OrganizationPlan['limits'][number];

type LimitLineProps = { limit: Limit };

/** One limit: what it counts, how much is used of it, and a bar; or what each event may have. */
function LimitLine({ limit: { key, limit, used } }: LimitLineProps) {
  const t = useTranslations('orgPlan');
  const names = useTranslations('orgPlan.names');
  const name = asHeading(names(key));

  if (used === null) {
    return <ListRow subtitle={t('perEvent', { limit })} title={name} />;
  }

  const share = used / Math.max(limit, 1);
  const isFull = used >= limit;

  return (
    <View className="gap-2 px-4 py-3">
      <View className="flex-row items-baseline justify-between gap-3">
        <Text className="shrink text-[15px] text-foreground" numberOfLines={1}>
          {name}
        </Text>
        <Text
          className={`text-sm tabular-nums ${isFull ? 'font-medium text-danger' : 'text-muted'}`}
        >
          {isFull ? t('full') : t('used', { used, limit })}
        </Text>
      </View>
      <ProgressBar
        accessibilityLabel={`${name}: ${t('used', { used, limit })}`}
        tone={isFull ? 'danger' : share >= NEARLY ? 'warning' : 'success'}
        value={share}
      />
      {DAILY.has(key) && <Text className="text-[13px] text-muted">{t('today')}</Text>}
    </View>
  );
}

/**
 * Settings › Organisation › Plan and limits (decision 1019), the dashboard's on a phone: the
 * account's standing, Mela's fee in its own currency, and each limit with how much of it is used,
 * amber near it and red at it.
 */
export function PlanScreen({ plan, currency, failed, onRetry }: PlanScreenProps) {
  const t = useTranslations('orgPlan');

  if (plan === undefined) {
    return (
      <SettingsPage>
        {failed ? (
          <ErrorState onRetry={onRetry} retry={t('retry')} title={t('failed')} />
        ) : (
          <RowsSkeleton rows={6} />
        )}
      </SettingsPage>
    );
  }

  const fee = plan.fees.find((each) => each.currency === currency);
  const amount = (minor: number) => formatMoney(money(minor, currency));

  return (
    <SettingsPage>
      <View className="gap-2">
        <ListCard look="inset">
          <ListRow subtitle={t(`trust.${plan.trustLevel}`)} title={t('trustLevel')} />
          {fee && (
            <ListRow
              subtitle={
                fee.fixedMinor > 0
                  ? t('feeTerms', {
                      percent: fee.percentBp / 100,
                      fixed: amount(fee.fixedMinor),
                      cap: amount(fee.capMinor),
                    })
                  : t('feePercentOnly', {
                      percent: fee.percentBp / 100,
                      cap: amount(fee.capMinor),
                    })
              }
              title={t('fee', { currency })}
            />
          )}
        </ListCard>
        <Text className="px-4 text-[13px] text-muted">{t('description')}</Text>
      </View>
      <Section title={t('limitsTitle')}>
        <ListCard look="inset">
          {plan.limits.map((limit) => (
            <LimitLine key={limit.key} limit={limit} />
          ))}
        </ListCard>
      </Section>
    </SettingsPage>
  );
}
