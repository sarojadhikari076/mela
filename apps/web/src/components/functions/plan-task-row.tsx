'use client';

import { Circle, CircleCheckFill } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import type { PlanTask } from '@mela/contracts';
import { dateInNepal } from '@mela/i18n';
import { useTranslations } from 'next-intl';

import { digits } from '../../lib/palace-dates';

import { useFunctionWords } from './function-words';

const DAYS_IN_MONTH = 30;
const DAYS_IN_WEEK = 7;
const MONTHS_FROM = 60;
const WEEKS_FROM = 14;

/** A task's words: the family's own, or the template's in the page's language. */
export function useTaskTitle() {
  const t = useTranslations('functions.plan');

  return (task: Pick<PlanTask, 'key' | 'title'>) =>
    task.title || (task.key ? t(`key.${task.key}`) : '');
}

type When = { text: string; tone: 'late' | 'soon' | null };

/**
 * "By 9 Mangsir 2083"; "Overdue" for one that lapsed while the family planned; "As soon as you
 * can" for one already past when the plan began, which no one missed; or, with no day fixed yet,
 * "3 months before the day".
 */
function useWhen() {
  const t = useTranslations('functions.plan');
  const words = useFunctionWords();
  const today = dateInNepal(new Date());

  return (task: PlanTask, startedOn: string): When | null => {
    if (task.due !== null) {
      if (task.doneAt === null && task.due < today) {
        return task.due < startedOn
          ? { text: t('soon'), tone: 'soon' }
          : { text: t('overdue', { day: words.bsDay(task.due) }), tone: 'late' };
      }

      return { text: t('dueBy', { day: words.bsDay(task.due) }), tone: null };
    }

    const days = task.daysBefore;

    if (days === null) {
      return null;
    }

    const [key, count] =
      days >= MONTHS_FROM
        ? (['monthsBefore', Math.round(days / DAYS_IN_MONTH)] as const)
        : days >= WEEKS_FROM
          ? (['weeksBefore', Math.round(days / DAYS_IN_WEEK)] as const)
          : (['before', days] as const);

    return {
      text: t(key, { count }).replace(String(count), digits(count, words.language)),
      tone: null,
    };
  };
}

type TaskMetaProps = { task: PlanTask; startedOn: string };

const TONES = { late: 'text-danger', soon: 'text-warning', none: '' } as const;

/** By when, and who; red once a date has passed with the task still undone. */
function TaskMeta({ task, startedOn }: TaskMetaProps) {
  const t = useTranslations('functions');
  const when = useWhen()(task, startedOn);
  const who =
    task.assignee === null
      ? null
      : task.assignee.role === 'HOST'
        ? t('people.host')
        : task.assignee.name;

  if (when === null && who === null) {
    return null;
  }

  return (
    <span className="flex flex-wrap gap-x-2 text-sm text-muted">
      {when && <span className={TONES[when.tone ?? 'none']}>{when.text}</span>}
      {when && who && <span aria-hidden>·</span>}
      {who && <span>{who}</span>}
    </span>
  );
}

export type PlanTaskRowProps = {
  task: PlanTask;
  /** The day the plan began, in Nepal: a task due before it is "as soon as you can". */
  startedOn: string;
  canTick: boolean;
  canEdit: boolean;
  onTick: () => void;
  onEdit: () => void;
};

/** A task with its tick, by when, and who; the rest of the row opens it. Done ones are struck. */
export function PlanTaskRow({
  task,
  startedOn,
  canTick,
  canEdit,
  onTick,
  onEdit,
}: PlanTaskRowProps) {
  const t = useTranslations('functions');
  const title = useTaskTitle()(task);
  const isDone = task.doneAt !== null;
  const body = (
    <>
      <span className={`block ${isDone ? 'text-muted line-through' : 'font-medium'}`}>{title}</span>
      {!isDone && <TaskMeta startedOn={startedOn} task={task} />}
    </>
  );

  return (
    <li className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
      <Button
        isIconOnly
        aria-label={t(isDone ? 'plan.markUndone' : 'plan.markDone', { task: title })}
        className="-ms-1.5 shrink-0"
        isDisabled={!canTick}
        size="sm"
        variant="ghost"
        onPress={onTick}
      >
        {isDone ? (
          <CircleCheckFill aria-hidden className="size-5 text-success" />
        ) : (
          <Circle aria-hidden className="size-5 text-muted" />
        )}
      </Button>
      {canEdit ? (
        <button className={ROW_BUTTON} type="button" onClick={onEdit}>
          {body}
        </button>
      ) : (
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 pt-1">{body}</div>
      )}
    </li>
  );
}

/** A row that opens its own form: the whole of it, as a phone expects, with no pencil to aim at. */
export const ROW_BUTTON =
  'flex min-w-0 flex-1 cursor-pointer flex-col gap-0.5 rounded-md pt-1 text-start outline-none transition-colors hover:opacity-80 focus-visible:ring-2 focus-visible:ring-focus';
