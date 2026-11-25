import type { Occasion, OccasionPlan, OccasionVendorList, PlanTask } from '@mela/contracts';
import { dateInNepal } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ProgressBar } from '@mela/native/ui/progress-bar';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { SumLine } from '@mela/native/ui/sum-line';
import { Card } from 'heroui-native';
import { RefreshControl, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { FunctionLeaf } from '../../shared/family/function-leaf';
import { PageScroll } from '../../shared/page-frame';

import { useOccasionWords } from './occasion-words';

type HeaderProps = { occasion: Occasion; placeLabel: string | null };

/** The kind and state, the name, the day in Bikram Sambat, where, and how big. */
function OccasionHeader({ occasion, placeLabel }: HeaderProps) {
  const t = useTranslations('occasion');
  const words = useOccasionWords();
  const size = [
    occasion.guestEstimate === null
      ? null
      : t('guests', {
          count: occasion.guestEstimate,
          shown: words.digits(String(occasion.guestEstimate)),
        }),
    occasion.budgetMinor === null
      ? null
      : t('budget', { amount: words.lakh(occasion.budgetMinor) }),
  ].filter((part) => part !== null);

  return (
    <View className="flex-row items-start gap-4 pb-2">
      <FunctionLeaf date={occasion.date} />
      <View className="flex-1 gap-1">
        <Text className="text-sm text-muted">
          {t(`kind.${occasion.kind}`)} · {t(`status.${occasion.status}`)}
        </Text>
        <Text accessibilityRole="header" className="text-2xl font-semibold text-foreground">
          {words.name(occasion)}
        </Text>
        <Text className="text-base text-foreground">
          {occasion.date === null ? t('noDay') : words.bs(occasion.date)}
        </Text>
        <Text className="text-sm text-muted">{placeLabel ?? t(`setting.${occasion.setting}`)}</Text>
        {size.length > 0 && <Text className="text-sm text-muted">{size.join(' · ')}</Text>}
      </View>
    </View>
  );
}

type PlanProps = {
  occasion: Occasion;
  plan: OccasionPlan;
  onTick: (task: PlanTask) => void;
};

/** What is still to do, soonest first, each ticked by whoever it was given to. */
function PlanSection({ occasion, plan, onTick }: PlanProps) {
  const t = useTranslations('occasion');
  const words = useOccasionWords();
  const startedOn = dateInNepal(new Date(occasion.createdAt));
  const open = plan.tasks.filter(({ doneAt }) => doneAt === null);
  const done = plan.tasks.length - open.length;
  const canPlan =
    occasion.status === 'PLANNING' &&
    (occasion.access.role === 'HOST' || occasion.access.permissions.includes('PLAN'));
  const mayTick = (task: PlanTask) =>
    canPlan || (occasion.status === 'PLANNING' && task.assignee?.id === occasion.access.memberId);

  return (
    <Section
      description={
        plan.tasks.length > 0
          ? t('progress', {
              done: words.digits(String(done)),
              total: words.digits(String(plan.tasks.length)),
            })
          : undefined
      }
      footer={done > 0 ? t('doneCount', { count: words.digits(String(done)) }) : undefined}
      title={t('plan')}
    >
      {open.length === 0 ? (
        <Text className="text-base text-muted">{t('planEmpty')}</Text>
      ) : (
        <ListCard inset="leading" look="inset">
          {open.map((task) => {
            const when = words.when(task, startedOn);
            const who =
              task.assignee === null
                ? null
                : task.assignee.role === 'HOST'
                  ? t('host')
                  : task.assignee.name;
            const title = words.task(task);

            return (
              <ListRow
                key={task.id}
                accessibilityLabel={t('markDone', { task: title })}
                leading={<IconTile name="toDo" tone={mayTick(task) ? 'accent' : 'neutral'} />}
                onPress={
                  mayTick(task)
                    ? () => {
                        onTick(task);
                      }
                    : undefined
                }
                pressOpens="action"
                subtitle={[when?.text, who].filter(Boolean).join(' · ') || undefined}
                subtitleTone={when?.tone === 'danger' ? 'danger' : undefined}
                title={title}
                titleLines={2}
              />
            );
          })}
        </ListCard>
      )}
    </Section>
  );
}

type CeremoniesProps = { occasion: Occasion };

function CeremoniesSection({ occasion }: CeremoniesProps) {
  const t = useTranslations('occasion');
  const words = useOccasionWords();

  return (
    <Section title={t('ceremonies')}>
      <ListCard inset="leading" look="inset">
        {occasion.ceremonies.map((ceremony) => (
          <ListRow
            key={ceremony.id}
            leading={<FunctionLeaf date={ceremony.date} />}
            subtitle={
              [
                ceremony.date === null ? t('noCeremonyDay') : null,
                ceremony.startMinute !== null && ceremony.endMinute !== null
                  ? words.shift(ceremony.startMinute, ceremony.endMinute)
                  : null,
                ceremony.place || null,
              ]
                .filter(Boolean)
                .join(' · ') || undefined
            }
            title={ceremony.name || t(`ceremony.${ceremony.kind}`)}
          />
        ))}
      </ListCard>
    </Section>
  );
}

type VendorsProps = { vendors: OccasionVendorList };
type MoneyCardProps = { totals: NonNullable<OccasionVendorList['totals']> };

/** The sums for a member who may see the money, as the family page's money card sets them. */
function MoneyCard({ totals }: MoneyCardProps) {
  const t = useTranslations('occasion');
  const words = useOccasionWords();

  return (
    <Card className="gap-4 p-4">
      <View className="gap-1">
        <Text className="text-sm font-medium text-muted">{t('owed')}</Text>
        <Text className="text-3xl font-semibold text-foreground tabular-nums">
          {words.lakh(totals.owedMinor)}
        </Text>
      </View>
      {totals.agreedMinor > 0 && (
        <ProgressBar
          accessibilityLabel={`${t('paid')} ${words.lakh(totals.paidMinor)}, ${t('agreed')} ${words.lakh(totals.agreedMinor)}`}
          tone="success"
          value={totals.paidMinor / totals.agreedMinor}
        />
      )}
      <View className="gap-2">
        <SumLine label={t('agreed')} value={words.lakh(totals.agreedMinor)} />
        <SumLine label={t('paid')} value={words.lakh(totals.paidMinor)} />
        {totals.budgetMinor !== null && (
          <SumLine label={t('budgetLabel')} value={words.lakh(totals.budgetMinor)} />
        )}
      </View>
    </Card>
  );
}

/** Every vendor and, for a member who may see the money, what was agreed and paid. */
function VendorsSection({ vendors }: VendorsProps) {
  const t = useTranslations('occasion');
  const words = useOccasionWords();

  return (
    <Section title={t('vendors')}>
      <View className="gap-3">
        {vendors.totals && <MoneyCard totals={vendors.totals} />}
        {vendors.vendors.length === 0 ? (
          <Text className="text-base text-muted">{t('noVendors')}</Text>
        ) : (
          <ListCard inset="leading" look="inset">
            {vendors.vendors.map((vendor) => (
              <ListRow
                key={vendor.id}
                leading={<IconTile name="guests" />}
                subtitle={t(`categories.${vendor.category}`)}
                title={vendor.name}
                value={vendor.agreedMinor === null ? undefined : words.lakh(vendor.agreedMinor)}
                valueDetail={
                  vendor.paidMinor === null || vendor.paidMinor === 0
                    ? undefined
                    : `${t('paid')} ${words.lakh(vendor.paidMinor)}`
                }
              />
            ))}
          </ListCard>
        )}
      </View>
    </Section>
  );
}

export type OccasionScreenProps = {
  occasion: Occasion;
  /** "Ward 4, Budhanilkantha, Kathmandu" for a function at home, once Nepal's places are read. */
  placeLabel?: string | null;
  isRefreshing: boolean;
  onRefresh: () => void;
  plan: OccasionPlan | null;
  /** Null for a member who may not see the vendors. */
  vendors: OccasionVendorList | null;
  onTick: (task: PlanTask) => void;
};

/**
 * A function planned on Mela (K1.7's first step, decision 1114): its day and place, the plan with
 * each task ticked off by whoever has it, its ceremonies, and its vendors and money for those who
 * may see them. Changing the rest is the storefront's for now, which the footer says.
 */
export function OccasionScreen({
  occasion,
  placeLabel,
  isRefreshing,
  onRefresh,
  plan,
  vendors,
  onTick,
}: OccasionScreenProps) {
  const t = useTranslations('occasion');

  return (
    <PageScroll refreshControl={<RefreshControl onRefresh={onRefresh} refreshing={isRefreshing} />}>
      <OccasionHeader occasion={occasion} placeLabel={placeLabel ?? null} />
      {occasion.access.role === 'COHOST' && (
        <Text className="text-sm text-muted">{t('asCohost', { name: occasion.access.name })}</Text>
      )}
      {plan && <PlanSection occasion={occasion} plan={plan} onTick={onTick} />}
      <CeremoniesSection occasion={occasion} />
      {vendors && <VendorsSection vendors={vendors} />}
      <Text className="text-sm text-muted">{t('onWeb')}</Text>
    </PageScroll>
  );
}
