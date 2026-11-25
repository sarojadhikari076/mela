'use client';

import { Button, FieldError, Input, Label, ListBox, Select, TextField } from '@heroui/react';
import { PLAN_TASK_TITLE_MAX_LENGTH, type OccasionPlan, type PlanTask } from '@mela/contracts';
import { Form, Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { DayPicker } from './day-field';

const NOBODY = 'nobody';

export type TaskValues = { title: string; dueOn: string | null; assigneeId: string | null };

type AssigneeFieldProps = {
  people: OccasionPlan['people'];
  value: string | null;
  onChange: (assigneeId: string | null) => void;
};

function AssigneeField({ people, value, onChange }: AssigneeFieldProps) {
  const t = useTranslations('functions');

  return (
    <Select
      fullWidth
      value={value ?? NOBODY}
      onChange={(key) => {
        onChange(key === NOBODY || typeof key !== 'string' ? null : key);
      }}
    >
      <Label>{t('plan.assignee')}</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          <ListBox.Item id={NOBODY} textValue={t('plan.nobody')}>
            {t('plan.nobody')}
            <ListBox.ItemIndicator />
          </ListBox.Item>
          {people.map((person) => {
            const name = person.role === 'HOST' ? t('people.host') : person.name;

            return (
              <ListBox.Item key={person.id} id={person.id} textValue={name}>
                {name}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            );
          })}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}

export type TaskFormProps = {
  task?: PlanTask;
  /** The task's words as the screens say them, for a template's task the family hasn't renamed. */
  shownTitle?: string;
  people: OccasionPlan['people'];
  submitLabel: string;
  onSubmit: (values: TaskValues) => Promise<string | null>;
  onRemove?: () => void;
};

/** One task: what, by when, and who. A template's task keeps its timing until a date is given. */
export function TaskForm({
  task,
  shownTitle = '',
  people,
  submitLabel,
  onSubmit,
  onRemove,
}: TaskFormProps) {
  const t = useTranslations('functions.plan');
  const [title, setTitle] = useState(task?.title || shownTitle);
  const [dueOn, setDueOn] = useState<string | null>(task?.due ?? null);
  const [assigneeId, setAssigneeId] = useState<string | null>(task?.assignee?.id ?? null);
  const [isChecked, setChecked] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [isPending, setPending] = useState(false);
  const isTitleMissing = title.trim() === '';

  async function submit() {
    setChecked(true);
    setProblem(null);

    if (isTitleMissing) {
      return;
    }

    setPending(true);
    setProblem(await onSubmit({ title: title.trim(), dueOn, assigneeId }));
    setPending(false);
  }

  return (
    <Form
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <TextField
        isInvalid={isChecked && isTitleMissing}
        isRequired
        maxLength={PLAN_TASK_TITLE_MAX_LENGTH}
        value={title}
        onChange={setTitle}
      >
        <Label>{t('task')}</Label>
        <Input autoComplete="off" />
        <FieldError />
      </TextField>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <DayPicker label={t('due')} value={dueOn} onChange={setDueOn} />
        <AssigneeField people={people} value={assigneeId} onChange={setAssigneeId} />
      </div>
      {problem && <Problem message={problem} />}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
        {onRemove ? (
          <Button variant="danger-soft" onPress={onRemove}>
            {t('remove')}
          </Button>
        ) : (
          <span />
        )}
        <Button isPending={isPending} type="submit">
          {submitLabel}
        </Button>
      </div>
    </Form>
  );
}
