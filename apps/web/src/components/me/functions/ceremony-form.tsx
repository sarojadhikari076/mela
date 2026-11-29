'use client';

import {
  Button,
  Description,
  FieldError,
  Input,
  Label,
  ListBox,
  Select,
  TextField,
  TimeField,
} from '@heroui/react';
import { parseTime, type Time } from '@internationalized/date';
import {
  CEREMONY_KINDS,
  CEREMONY_NAME_MAX_LENGTH,
  CEREMONY_PLACE_MAX_LENGTH,
  type Ceremony,
  type CeremonyInput,
  type CeremonyKind,
} from '@mela/contracts';
import { Form, Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { DayPicker } from './day-field';

const isCeremonyKind = (value: unknown): value is CeremonyKind =>
  (CEREMONY_KINDS as readonly unknown[]).includes(value);

const MINUTES_IN_HOUR = 60;

const timeOf = (minutes: number | null) =>
  minutes === null
    ? null
    : parseTime(
        `${String(Math.floor(minutes / MINUTES_IN_HOUR)).padStart(2, '0')}:${String(minutes % MINUTES_IN_HOUR).padStart(2, '0')}`,
      );

const minutesOf = (time: Time | null) =>
  time === null ? null : time.hour * MINUTES_IN_HOUR + time.minute;

type ClockFieldProps = {
  label: string;
  value: Time | null;
  isInvalid?: boolean;
  onChange: (time: Time | null) => void;
};

function ClockField({ label, value, isInvalid = false, onChange }: ClockFieldProps) {
  return (
    <TimeField fullWidth hourCycle={24} isInvalid={isInvalid} value={value} onChange={onChange}>
      <Label>{label}</Label>
      <TimeField.Group>
        <TimeField.Input>{(segment) => <TimeField.Segment segment={segment} />}</TimeField.Input>
      </TimeField.Group>
    </TimeField>
  );
}

type CeremonyDraft = {
  kind: CeremonyKind;
  name: string;
  date: string | null;
  start: Time | null;
  end: Time | null;
  place: string;
};

const NEW_CEREMONY: CeremonyDraft = {
  kind: 'OTHER',
  name: '',
  date: null,
  start: null,
  end: null,
  place: '',
};

function draftOf(ceremony: Ceremony | undefined): CeremonyDraft {
  if (!ceremony) {
    return NEW_CEREMONY;
  }

  const { kind, name, date, startMinute, endMinute, place } = ceremony;

  return { kind, name, date, start: timeOf(startMinute), end: timeOf(endMinute), place };
}

function problemsOf({ kind, name, start, end }: CeremonyDraft) {
  return {
    name: kind === 'OTHER' && name.trim() === '',
    end: start !== null && end !== null && (minutesOf(end) ?? 0) <= (minutesOf(start) ?? 0),
  };
}

const inputOf = (draft: CeremonyDraft): CeremonyInput => ({
  kind: draft.kind,
  name: draft.name.trim(),
  date: draft.date,
  startMinute: minutesOf(draft.start),
  endMinute: minutesOf(draft.end),
  place: draft.place.trim(),
});

type WhichFieldsProps = {
  draft: CeremonyDraft;
  isNameInvalid: boolean;
  onChange: (patch: Partial<CeremonyDraft>) => void;
};

/** Which ceremony, and its own name beside it, which one the family makes up must have. */
function WhichFields({ draft, isNameInvalid, onChange }: WhichFieldsProps) {
  const t = useTranslations('functions');

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Select
        fullWidth
        value={draft.kind}
        onChange={(key) => {
          if (isCeremonyKind(key)) {
            onChange({ kind: key });
          }
        }}
      >
        <Label>{t('page.ceremonyKind')}</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            {CEREMONY_KINDS.map((value) => (
              <ListBox.Item key={value} id={value} textValue={t(`ceremony.${value}`)}>
                {t(`ceremony.${value}`)}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
          </ListBox>
        </Select.Popover>
      </Select>
      <TextField
        isInvalid={isNameInvalid}
        isRequired={draft.kind === 'OTHER'}
        maxLength={CEREMONY_NAME_MAX_LENGTH}
        value={draft.name}
        onChange={(name) => {
          onChange({ name });
        }}
      >
        <Label>{t('page.ceremonyName')}</Label>
        <Input autoComplete="off" />
        <FieldError />
      </TextField>
    </div>
  );
}

export type CeremonyFormProps = {
  ceremony?: Ceremony;
  submitLabel: string;
  /** Says what went wrong, or null once it is saved. */
  onSubmit: (input: CeremonyInput) => Promise<string | null>;
  onRemove?: () => void;
};

/** One ceremony: which, its own name if the family calls it something else, its day, time and place. */
export function CeremonyForm({ ceremony, submitLabel, onSubmit, onRemove }: CeremonyFormProps) {
  const t = useTranslations('functions');
  const [draft, setDraft] = useState(() => draftOf(ceremony));
  const [isChecked, setChecked] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [isPending, setPending] = useState(false);
  const problems = problemsOf(draft);
  const change = (patch: Partial<CeremonyDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
  };

  async function submit() {
    setChecked(true);
    setProblem(null);

    if (problems.name || problems.end) {
      return;
    }

    setPending(true);
    setProblem(await onSubmit(inputOf(draft)));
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
      <WhichFields draft={draft} isNameInvalid={isChecked && problems.name} onChange={change} />
      <DayPicker
        label={t('page.ceremonyDay')}
        value={draft.date}
        onChange={(date) => {
          change({ date });
        }}
      />
      <div className="grid grid-cols-2 gap-4">
        <ClockField
          label={t('page.startTime')}
          value={draft.start}
          onChange={(start) => {
            change({ start });
          }}
        />
        <ClockField
          isInvalid={isChecked && problems.end}
          label={t('page.endTime')}
          value={draft.end}
          onChange={(end) => {
            change({ end });
          }}
        />
      </div>
      <TextField
        maxLength={CEREMONY_PLACE_MAX_LENGTH}
        value={draft.place}
        onChange={(place) => {
          change({ place });
        }}
      >
        <Label>{t('page.place')}</Label>
        <Input autoComplete="off" />
        <Description>{t('page.placeHint')}</Description>
      </TextField>
      {problem && <Problem message={problem} />}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
        {onRemove ? (
          <Button variant="danger-soft" onPress={onRemove}>
            {t('page.removeCeremony')}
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
