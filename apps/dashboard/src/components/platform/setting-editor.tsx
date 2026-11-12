'use client';

import {
  Button,
  Description,
  FieldError,
  Input,
  Label,
  Paragraph,
  Switch,
  TextArea,
  TextField,
} from '@heroui/react';
import { platformSettingsControllerUpdate } from '@mela/api-client';
import type { PlatformSettingKey } from '@mela/contracts';
import { FormSheet, Problem } from '@mela/ui';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { SETTING_FORMS, type SettingField } from '../../lib/setting-forms';

import { run, useDone } from './use-staff-action';

const REASON_MIN_LENGTH = 10;

export type SettingEditorProps = {
  settingKey: PlatformSettingKey;
  title: string;
  value: unknown;
  onClose: () => void;
};

type Change = { label: string; before: string; after: string };

/**
 * Changes one of Mela's settings in two steps (decision 500): the fields, then what changes, before
 * and after, with the reason the platform log keeps. Nothing is sent until the second step.
 */
export function SettingEditor({ settingKey, title, value, onClose }: SettingEditorProps) {
  const done = useDone();
  const form = SETTING_FORMS[settingKey]();
  const before = form.toText(value);
  const [text, setText] = useState(before);
  const [invalid, setInvalid] = useState<{ field: string; error: string } | null>(null);
  const [review, setReview] = useState<{ value: unknown; changes: Change[] } | null>(null);
  const [reason, setReason] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  function toReview() {
    const parsed = form.fromText(text);

    if ('error' in parsed) {
      setInvalid(parsed);
      return;
    }

    setInvalid(null);
    setReview({
      value: parsed.value,
      changes: form.fields
        .filter(({ id }) => (before[id] ?? '') !== (text[id] ?? ''))
        .map(({ id, label }) => ({
          label,
          before: before[id] || 'default',
          after: text[id] || 'default',
        })),
    });
  }

  async function save() {
    if (!review || reason.trim().length < REASON_MIN_LENGTH) {
      return;
    }

    setIsSaving(true);

    const failure = await run(() =>
      platformSettingsControllerUpdate({
        client: browserApi,
        path: { key: settingKey },
        body: { value: review.value, reason: reason.trim() },
      }),
    );

    setIsSaving(false);
    setProblem(failure);

    if (!failure) {
      onClose();
      done(`${title} saved`);
    }
  }

  return (
    <FormSheet title={title} onClose={onClose}>
      <div className="flex flex-col gap-4">
        {problem && <Problem message={problem} />}
        {review ? (
          <>
            <ReviewStep
              changes={review.changes}
              isSaving={isSaving}
              reason={reason}
              onBack={() => {
                setReview(null);
              }}
              onReason={setReason}
              onSave={() => void save()}
            />
          </>
        ) : (
          <>
            <SettingFields
              fields={form.fields}
              invalid={invalid}
              isSwitches={settingKey === 'features'}
              text={text}
              onChange={setText}
            />
            <Button onPress={toReview}>Review the change</Button>
          </>
        )}
      </div>
    </FormSheet>
  );
}

type SettingFieldsProps = {
  fields: readonly SettingField[];
  text: Record<string, string>;
  invalid: { field: string; error: string } | null;
  /** Feature switches are on or off; every other field is typed. */
  isSwitches: boolean;
  onChange: (text: Record<string, string>) => void;
};

function SettingFields({ fields, text, invalid, isSwitches, onChange }: SettingFieldsProps) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {fields.map(({ id, label, hint }) =>
        isSwitches ? (
          <Switch
            key={id}
            isSelected={text[id] !== 'off'}
            onChange={(isOn) => {
              onChange({ ...text, [id]: isOn ? 'on' : 'off' });
            }}
          >
            <Switch.Content>
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
              <Label>{label}</Label>
            </Switch.Content>
          </Switch>
        ) : (
          <TextField
            key={id}
            isInvalid={invalid?.field === id}
            validationBehavior="aria"
            value={text[id] ?? ''}
            onChange={(next) => {
              onChange({ ...text, [id]: next });
            }}
          >
            <Label>{label}</Label>
            <Input inputMode="decimal" />
            {invalid?.field === id ? (
              <FieldError>{invalid.error}</FieldError>
            ) : (
              <Description>{hint}</Description>
            )}
          </TextField>
        ),
      )}
    </div>
  );
}

type ReviewStepProps = {
  changes: readonly Change[];
  reason: string;
  isSaving: boolean;
  onReason: (reason: string) => void;
  onBack: () => void;
  onSave: () => void;
};

/** What changes, before and after, and why, which nothing is sent without. */
function ReviewStep({ changes, reason, isSaving, onReason, onBack, onSave }: ReviewStepProps) {
  return (
    <>
      {changes.length === 0 ? (
        <Paragraph size="sm">Nothing has changed.</Paragraph>
      ) : (
        <ul className="flex flex-col gap-1 text-sm" aria-label="What changes">
          {changes.map(({ label, before: was, after }) => (
            <li key={label}>
              <span className="font-medium">{label}</span>: {was} → {after}
            </li>
          ))}
        </ul>
      )}
      <TextField
        fullWidth
        isInvalid={reason.length > 0 && reason.trim().length < REASON_MIN_LENGTH}
        isRequired
        validationBehavior="aria"
        value={reason}
        onChange={onReason}
      >
        <Label>Why?</Label>
        <TextArea rows={3} />
        <Description>The platform log keeps it, with what changed.</Description>
        <FieldError>Say why, in at least {REASON_MIN_LENGTH} characters</FieldError>
      </TextField>
      <div className="flex gap-2">
        <Button variant="secondary" onPress={onBack}>
          Back
        </Button>
        <Button isDisabled={changes.length === 0} isPending={isSaving} onPress={onSave}>
          Save
        </Button>
      </div>
    </>
  );
}
