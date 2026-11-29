import type { OccasionPlan, PlanTask, PlanTaskChange } from '@mela/contracts';
import { FormField, Notice } from '@mela/native/ui/form-field';
import { FormGroup } from '@mela/native/ui/form-group';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { useOccasionWords } from '../../shared/family/occasion-words';
import { SelectField } from '../../shared/select-field';

import { WhenGroup, type DayChoice } from './start-fields';

const NOBODY = 'nobody';

type TaskValues = { title: string };

/**
 * What the form saves: for a new task, all of it; for one changed, only what changed, so a
 * checklist task keeps its words in both languages and its day keeps moving with the function's.
 */
export type TaskInput = Omit<PlanTaskChange, 'isDone'>;

export type TaskFormProps = {
  /** The task being changed; none for a new one. */
  task?: PlanTask;
  /** Whom a task can go to: the host and the co-hosts, by name. */
  people: OccasionPlan['people'];
  /** Saves it; a problem to show, or null once it's kept. */
  onSave: (task: TaskInput) => Promise<string | null>;
};

type AssigneeWordsArgs = { nobody: string; host: string };

/** Whom a task can go to: nobody yet, the host, and each co-host by name. */
function assigneeOptions(people: OccasionPlan['people'], words: AssigneeWordsArgs) {
  return [
    { value: NOBODY, label: words.nobody },
    ...people.map(({ id, name, role }) => ({
      value: id,
      label: role === 'HOST' ? words.host : name,
    })),
  ];
}

/** The form as it opens: the task's own answers, or a new one's blanks. */
const initialOf = (task: PlanTask | undefined) => ({
  title: task?.title ?? '',
  due: task?.due ?? null,
  assigneeId: task?.assignee?.id ?? null,
  hasTemplate: task?.key !== null && task?.key !== undefined,
});

type Answers = { typed: string; due: string | null; assigneeId: string | null };

/** All of a new task; of one changed, only what differs, so nothing the template set is frozen. */
function changesOf(task: PlanTask | undefined, { typed, due, assigneeId }: Answers): TaskInput {
  if (task === undefined) {
    return { title: typed, dueOn: due, assigneeId };
  }

  return {
    ...(typed !== '' && typed !== task.title && { title: typed }),
    ...(due !== task.due && { dueOn: due }),
    ...(assigneeId !== (task.assignee?.id ?? null) && { assigneeId }),
  };
}

/**
 * A task of the plan (decision 1117), as on the storefront: what to do, by when, and who has it.
 * A checklist task keeps its own words, in either language, until the family writes its own; its
 * day is the template's until one is picked.
 */
export function TaskForm({ task, people, onSave }: TaskFormProps) {
  const t = useTranslations('occasion.task');
  const words = useOccasionWords();
  const language = useLocale() === 'ne' ? 'ne' : 'en';
  const initial = initialOf(task);
  const [due, setDue] = useState<DayChoice>({ date: initial.due, isOther: false });
  const [assigneeId, setAssigneeId] = useState(initial.assigneeId);
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, setError, formState } = useForm<TaskValues>({
    defaultValues: { title: initial.title },
  });
  const template = initial.hasTemplate && task ? words.task(task) : null;

  const save = handleSubmit(async ({ title }) => {
    const typed = title.trim();

    // A checklist task left as it was keeps the template's words; anything else needs some.
    if (typed === '' && template === null) {
      setError('title', { message: t('titleNeeded') });

      return;
    }

    setProblem(await onSave(changesOf(task, { typed, due: due.date, assigneeId })));
  });

  return (
    <View className="gap-4">
      <FormGroup>
        <FormField
          autoFocus={task === undefined}
          control={control}
          kind="itemName"
          label={t('title')}
          name="title"
          placeholder={template ?? t('titlePlaceholder')}
        />
        <SelectField
          label={t('assignee')}
          onChange={(value) => {
            setAssigneeId(value === NOBODY ? null : value);
          }}
          options={assigneeOptions(people, { nobody: t('nobody'), host: t('host') })}
          value={assigneeId ?? NOBODY}
        />
      </FormGroup>
      <WhenGroup
        day={due}
        labels={{ day: t('due'), open: t('noDue'), other: t('pickDue') }}
        language={language}
        onDay={setDue}
        saait={[]}
      />
      {problem !== null && <Notice status="danger" title={problem} />}
      <Button isDisabled={formState.isSubmitting} onPress={() => void save()} size="lg">
        {t('save')}
      </Button>
    </View>
  );
}
