import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { useTranslations } from 'use-intl';

import { FunctionLeaf } from '../../shared/family/function-leaf';
import type { ReachedFunction } from '../../shared/family/reach';
import type { ReachedOccasion } from '../../shared/family/reached-occasions';

import { groupFunctions } from './function-groups';

/** One row of the tab: a palace booking's function or one the family plans on Mela. */
type FunctionRow = {
  key: string;
  date: string | null;
  title: string;
  subtitle: string;
  value: string;
  isCancelled: boolean;
  onPress: () => void;
};

type FunctionRowsProps = { title: string; rows: readonly FunctionRow[] };

/** A run of functions, each led by its Bikram Sambat day, with whose it is and where. */
export function FunctionRows({ title, rows }: FunctionRowsProps) {
  if (rows.length === 0) {
    return null;
  }

  return (
    <Section title={title}>
      <ListCard inset="leading">
        {rows.map((row) => (
          <ListRow
            key={row.key}
            leading={<FunctionLeaf date={row.date} />}
            onPress={row.onPress}
            pressOpens="page"
            subtitle={row.subtitle}
            title={row.title}
            value={row.value || undefined}
            valueTone={row.isCancelled ? 'danger' : undefined}
          />
        ))}
      </ListCard>
    </Section>
  );
}

// The arrays are made fresh for the sort: Hermes has no `toSorted` (decision 999).
const soonestFirst = (rows: FunctionRow[]) =>
  rows.sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999'));
const latestFirst = (rows: FunctionRow[]) =>
  rows.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));

type RowsInput = {
  functions: readonly ReachedFunction[];
  plans: readonly ReachedOccasion[];
  today: string;
  onOpen: (fn: ReachedFunction) => void;
  onOpenPlan: (occasion: ReachedOccasion) => void;
};

/**
 * The tab's rows, coming up and past: a palace's functions by the venue's day and state, and the
 * family's own plans with them (decision 1114), a plan coming up until it is done or called off.
 */
export function useFunctionRows({ functions, plans, today, onOpen, onOpenPlan }: RowsInput) {
  const family = useTranslations('family');
  const t = useTranslations('occasion');
  const { upcoming, past } = groupFunctions(functions, today);
  const palaceRow = (fn: ReachedFunction): FunctionRow => ({
    key: fn.id,
    date: fn.date,
    title: fn.familyName,
    subtitle: `${family(`occasion.${fn.occasion}`)} · ${fn.venueName}`,
    value: family(`status.${fn.status}`),
    isCancelled: fn.status === 'CANCELLED',
    onPress: () => {
      onOpen(fn);
    },
  });
  const planRow = (occasion: ReachedOccasion): FunctionRow => ({
    key: occasion.id,
    date: occasion.date,
    title: occasion.title || t(`kind.${occasion.kind}`),
    // "Not decided yet" says nothing a row needs, and planning is every plan's state until it ends.
    subtitle: [
      occasion.title ? t(`kind.${occasion.kind}`) : null,
      occasion.date === null ? t('noDay') : null,
      occasion.setting === 'UNDECIDED' ? null : t(`setting.${occasion.setting}`),
    ]
      .filter((part) => part !== null)
      .join(' · '),
    value: occasion.status === 'PLANNING' ? '' : t(`status.${occasion.status}`),
    isCancelled: occasion.status === 'CANCELLED',
    onPress: () => {
      onOpenPlan(occasion);
    },
  });
  const isPlanning = ({ status }: ReachedOccasion) => status === 'PLANNING';

  return {
    upcoming: soonestFirst([...upcoming.map(palaceRow), ...plans.filter(isPlanning).map(planRow)]),
    past: latestFirst([
      ...past.map(palaceRow),
      ...plans.filter((plan) => !isPlanning(plan)).map(planRow),
    ]),
  };
}
