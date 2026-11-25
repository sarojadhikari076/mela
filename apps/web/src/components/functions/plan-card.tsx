'use client';

import { ChevronDown, Plus } from '@gravity-ui/icons';
import { Button, Heading, Paragraph } from '@heroui/react';
import {
  occasionCan,
  type Occasion,
  type OccasionPlan,
  type PlanTask,
  type PlanTaskChange,
} from '@mela/contracts';
import { dateInNepal } from '@mela/i18n';
import { FormSheet } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';

import { digits } from '../../lib/palace-dates';

import { useFunctionWords } from './function-words';
import { PlanTaskRow, useTaskTitle } from './plan-task-row';
import { TaskForm, type TaskValues } from './task-form';
import { usePlan } from './use-plan';

type Editing = { task: PlanTask | null } | null;

/** What's next, without the whole year's list at once. */
const FIRST_SHOWN = 5;

/** Only what changed, so a template's task keeps its words and its timing unless given new. */
function changeOf(task: PlanTask, shownTitle: string, values: TaskValues): PlanTaskChange {
  return {
    ...(values.title === shownTitle ? {} : { title: values.title }),
    ...(values.dueOn === task.due ? {} : { dueOn: values.dueOn }),
    assigneeId: values.assigneeId,
  };
}

type OpenTasksProps = { tasks: PlanTask[]; children: (tasks: PlanTask[]) => ReactNode };

/** What is still to do, the next few first, the rest a tap away. */
function OpenTasks({ tasks, children }: OpenTasksProps) {
  const t = useTranslations('functions.plan');
  const { language } = useFunctionWords();
  const [isAllShown, setAllShown] = useState(false);
  const shown = isAllShown ? tasks : tasks.slice(0, FIRST_SHOWN);

  if (tasks.length === 0) {
    return null;
  }

  return (
    <>
      <ul className="flex flex-col divide-y divide-separator">{children(shown)}</ul>
      {shown.length < tasks.length && (
        <Button
          className="self-start"
          size="sm"
          variant="ghost"
          onPress={() => {
            setAllShown(true);
          }}
        >
          {t('showAll', { count: digits(tasks.length, language) })}
          <ChevronDown aria-hidden />
        </Button>
      )}
    </>
  );
}

type DoneTasksProps = { tasks: PlanTask[]; children: ReactNode };

/** What is done, folded away under its count, opened on a tap. */
function DoneTasks({ tasks, children }: DoneTasksProps) {
  const t = useTranslations('functions.plan');
  const { language } = useFunctionWords();
  const [isOpen, setOpen] = useState(false);

  if (tasks.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-2 border-t border-separator pt-3">
      <Button
        aria-expanded={isOpen}
        className="self-start"
        size="sm"
        variant="ghost"
        onPress={() => {
          setOpen((open) => !open);
        }}
      >
        {t('doneTitle', { count: digits(tasks.length, language) })}
        <ChevronDown aria-hidden className={isOpen ? 'rotate-180' : ''} />
      </Button>
      {isOpen && <ul className="flex flex-col divide-y divide-separator">{children}</ul>}
    </div>
  );
}

type TaskSheetProps = {
  task: PlanTask | null;
  people: OccasionPlan['people'];
  onClose: () => void;
  onSave: (values: TaskValues) => Promise<string | null>;
  onRemove: (taskId: string) => Promise<string | null>;
};

/** Adding a task, or changing or removing one, in a sheet over the page. */
function TaskSheet({ task, people, onClose, onSave, onRemove }: TaskSheetProps) {
  const t = useTranslations('functions.plan');
  const titleOf = useTaskTitle();

  return (
    <FormSheet title={task ? t('edit', { task: titleOf(task) }) : t('add')} onClose={onClose}>
      <TaskForm
        people={people}
        shownTitle={task ? titleOf(task) : ''}
        submitLabel={t('save')}
        task={task ?? undefined}
        onRemove={
          task
            ? () => {
                void onRemove(task.id).then(onClose);
              }
            : undefined
        }
        onSubmit={onSave}
      />
    </FormSheet>
  );
}

export type PlanCardProps = { occasion: Occasion; token: string };

/**
 * The plan (K1.5): what is still to do, soonest first, each ticked off by whoever it was given
 * to; what is done folds away below. Anyone with `PLAN` adds, changes and removes tasks.
 */
export function PlanCard({ occasion, token }: PlanCardProps) {
  const t = useTranslations('functions.plan');
  const { language } = useFunctionWords();
  const titleOf = useTaskTitle();
  const { plan, isLoaded, add, change, remove, suggest } = usePlan(
    occasion.id,
    token,
    occasion.date,
  );
  const [editing, setEditing] = useState<Editing>(null);
  const isPlanning = occasion.status === 'PLANNING';
  const canPlan = isPlanning && occasionCan(occasion.access, 'PLAN');
  const open = plan.tasks.filter(({ doneAt }) => doneAt === null);
  const startedOn = dateInNepal(new Date(occasion.createdAt));
  const done = plan.tasks.filter(({ doneAt }) => doneAt !== null);

  const canTick = (task: PlanTask) =>
    isPlanning && (canPlan || task.assignee?.id === occasion.access.memberId);

  const row = (task: PlanTask) => (
    <PlanTaskRow
      key={task.id}
      canEdit={canPlan}
      canTick={canTick(task)}
      startedOn={startedOn}
      task={task}
      onEdit={() => {
        setEditing({ task });
      }}
      onTick={() => void change(task.id, { isDone: task.doneAt === null })}
    />
  );

  const save = async (values: TaskValues) => {
    const task = editing?.task;
    const failed = task
      ? await change(task.id, changeOf(task, titleOf(task), values))
      : await add(values);

    if (failed === null) {
      setEditing(null);
    }

    return failed;
  };

  return (
    <section
      aria-labelledby="plan-title"
      className="flex flex-col gap-4 rounded-2xl border border-separator bg-surface p-5 text-surface-foreground sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Heading className="text-lg font-semibold" id="plan-title" level={2}>
            {t('title')}
          </Heading>
          {plan.tasks.length > 0 && (
            <Paragraph className="text-muted" size="sm">
              {t('progress', {
                done: digits(done.length, language),
                total: digits(plan.tasks.length, language),
              })}
            </Paragraph>
          )}
        </div>
        {canPlan && (
          <Button
            className="shrink-0"
            size="sm"
            variant="secondary"
            onPress={() => {
              setEditing({ task: null });
            }}
          >
            <Plus aria-hidden />
            {t('add')}
          </Button>
        )}
      </div>
      {isLoaded && plan.tasks.length === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Paragraph className="text-muted">{t('empty')}</Paragraph>
          {canPlan && (
            <Button size="sm" variant="secondary" onPress={() => void suggest()}>
              {t('suggest')}
            </Button>
          )}
        </div>
      )}
      <OpenTasks tasks={open}>{(tasks) => tasks.map(row)}</OpenTasks>
      <DoneTasks tasks={done}>{done.map(row)}</DoneTasks>
      {editing && (
        <TaskSheet
          people={plan.people}
          task={editing.task}
          onClose={() => {
            setEditing(null);
          }}
          onRemove={(id) => remove(id)}
          onSave={save}
        />
      )}
    </section>
  );
}
