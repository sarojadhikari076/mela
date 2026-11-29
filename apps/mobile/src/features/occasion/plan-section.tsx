import type { Occasion, OccasionPlan, PlanTask } from '@mela/contracts';
import { dateInNepal } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import type { RowAction } from '@mela/native/ui/row-actions';
import { Section } from '@mela/native/ui/section';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { useOccasionWords } from '../../shared/family/occasion-words';

/** What the plan lets a member do: tick off and back, and for a planner, add, change and remove. */
export type PlanActions = {
  onTick: (task: PlanTask, isDone: boolean) => void;
  onAdd: () => void;
  onChange: (task: PlanTask) => void;
  onRemove: (task: PlanTask) => void;
};

type PlanSectionProps = PlanActions & { occasion: Occasion; plan: OccasionPlan };

type TaskRowProps = {
  task: PlanTask;
  startedOn: string;
  mayTick: boolean;
  /** A planner's: changing and removing it, from a long press or a swipe. */
  actions: readonly RowAction[];
  onTick: (isDone: boolean) => void;
};

/** Its menu and swipes, for a planner; none for anyone else. */
function rowActions(actions: readonly RowAction[], title: string, cancel: string) {
  return actions.length === 0
    ? {}
    : { menu: { title, cancel, actions }, swipes: { trailing: actions } };
}

/** The tick's mark: done or to do, in colour only where this member may tick it. */
function tickTile(isDone: boolean, mayTick: boolean) {
  const tone = !mayTick ? 'neutral' : isDone ? 'success' : 'accent';

  return <IconTile name={isDone ? 'checkCircle' : 'toDo'} tone={tone} />;
}

/** One task: tick it off with a tap; a planner's long press or swipe changes or removes it. */
function TaskRow({ task, startedOn, mayTick, actions, onTick }: TaskRowProps) {
  const t = useTranslations('occasion');
  const common = useTranslations('common');
  const words = useOccasionWords();
  const isDone = task.doneAt !== null;
  const when = isDone ? null : words.when(task, startedOn);
  const title = words.task(task);

  return (
    <ListRow
      {...rowActions(actions, title, common('cancel'))}
      accessibilityLabel={t(isDone ? 'markUndone' : 'markDone', { task: title })}
      leading={tickTile(isDone, mayTick)}
      onPress={
        mayTick
          ? () => {
              onTick(!isDone);
            }
          : undefined
      }
      pressOpens="action"
      subtitle={[when?.text, whoHas(task, t('host'))].filter(Boolean).join(' · ') || undefined}
      subtitleTone={when?.tone === 'danger' ? 'danger' : undefined}
      title={title}
      titleLines={2}
    />
  );
}

/** Whom a task is given to: "The host", a co-host's name, or nobody. */
const whoHas = ({ assignee }: PlanTask, host: string) =>
  assignee === null ? null : assignee.role === 'HOST' ? host : assignee.name;

/**
 * What is still to do, soonest first, each ticked off by whoever it was given to (decision 1110);
 * a planner adds a task from the heading, and changes or removes one from its row (decision 1117).
 * The done ones wait under the list, a tap away, to be ticked back on.
 */
export function PlanSection({
  occasion,
  plan,
  onTick,
  onAdd,
  onChange,
  onRemove,
}: PlanSectionProps) {
  const t = useTranslations('occasion');
  const task = useTranslations('occasion.task');
  const words = useOccasionWords();
  const [showsDone, setShowsDone] = useState(false);
  const startedOn = dateInNepal(new Date(occasion.createdAt));
  const open = plan.tasks.filter(({ doneAt }) => doneAt === null);
  const done = plan.tasks.filter(({ doneAt }) => doneAt !== null);
  const isPlanning = occasion.status === 'PLANNING';
  const canPlan =
    isPlanning && (occasion.access.role === 'HOST' || occasion.access.permissions.includes('PLAN'));
  const mayTick = (each: PlanTask) =>
    canPlan || (isPlanning && each.assignee?.id === occasion.access.memberId);
  const actionsOf = (each: PlanTask): RowAction[] =>
    canPlan
      ? [
          {
            label: task('change'),
            icon: 'edit',
            tone: 'neutral',
            onPress: () => {
              onChange(each);
            },
          },
          {
            label: task('remove'),
            icon: 'delete',
            isDestructive: true,
            onPress: () => {
              onRemove(each);
            },
          },
        ]
      : [];
  const rowOf = (each: PlanTask) => (
    <TaskRow
      actions={actionsOf(each)}
      key={each.id}
      mayTick={mayTick(each)}
      onTick={(isDone) => {
        onTick(each, isDone);
      }}
      startedOn={startedOn}
      task={each}
    />
  );

  return (
    <Section
      action={canPlan ? { label: t('addTask'), onPress: onAdd, icon: 'add' } : undefined}
      description={
        plan.tasks.length > 0
          ? t('progress', {
              done: words.digits(String(done.length)),
              total: words.digits(String(plan.tasks.length)),
            })
          : undefined
      }
      title={t('plan')}
    >
      <View className="gap-3">
        {open.length === 0 ? (
          <Text className="text-base text-muted">{t('planEmpty')}</Text>
        ) : (
          <ListCard inset="leading" look="inset">
            {open.map(rowOf)}
          </ListCard>
        )}
        {done.length > 0 && (
          <Text
            accessibilityRole="button"
            className="py-1 text-sm font-medium text-accent"
            onPress={() => {
              setShowsDone((shown) => !shown);
            }}
          >
            {showsDone
              ? t('hideDone')
              : t('showDone', { count: words.digits(String(done.length)) })}
          </Text>
        )}
        {showsDone && done.length > 0 && (
          <ListCard inset="leading" look="inset">
            {done.map(rowOf)}
          </ListCard>
        )}
      </View>
    </Section>
  );
}
