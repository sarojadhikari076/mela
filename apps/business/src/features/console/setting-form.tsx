import { platformReasonTextSchema, type PlatformSettingKey } from '@mela/contracts';
import { SETTING_FORMS, type SettingField } from '@mela/i18n';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Button, Switch } from 'heroui-native';
import { useState } from 'react';
import { useController, useForm, type Control } from 'react-hook-form';
import { View } from 'react-native';

import { useDiscardGuard } from '../../shared/discard-guard';
import { FormField, Notice } from '../../shared/form-parts';

export type SettingFormProps = {
  settingKey: PlatformSettingKey;
  value: unknown;
  /** Null once saved, else why not. */
  onSave: (value: unknown, reason: string) => Promise<string | null>;
};

type Values = Record<string, string>;

type SwitchFieldProps = { control: Control<Values>; field: SettingField };

/** A feature's switch at its row's end, which the shared form reads as "on" or "off". */
function SwitchField({ control, field }: SwitchFieldProps) {
  const { field: input } = useController({ control, name: field.id });

  return (
    <ListRow
      title={field.label}
      trailing={
        <Switch
          accessibilityLabel={field.label}
          isSelected={input.value === 'on'}
          onSelectedChange={(on) => {
            input.onChange(on ? 'on' : 'off');
          }}
        />
      }
    />
  );
}

/**
 * One platform setting changed (decision 1032), from the fields `@mela/i18n` gives each setting:
 * numbers, amounts, percentages and versions as typed, a feature as a switch, with the reason the
 * log keeps. The API checks the value against the setting's own rule again.
 */
export function SettingForm({ settingKey, value, onSave }: SettingFormProps) {
  const form = SETTING_FORMS[settingKey]();
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState, setError } = useForm<Values>({
    defaultValues: { ...form.toText(value), reason: '' },
  });
  useDiscardGuard(formState);
  const save = handleSubmit(async ({ reason = '', ...text }) => {
    setProblem(null);

    const parsed = form.fromText(text);
    const why = platformReasonTextSchema.safeParse(reason);

    if ('field' in parsed) {
      setError(parsed.field, { message: parsed.error });
      return;
    }

    if (!why.success) {
      setError('reason', { message: why.error.issues[0]?.message ?? 'Say why' });
      return;
    }

    setProblem(await onSave(parsed.value, why.data));
  });

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      {settingKey === 'features' ? (
        // Switches down one card, as iOS's Settings lays them out.
        <ListCard look="inset">
          {form.fields.map((field) => (
            <SwitchField control={control} field={field} key={field.id} />
          ))}
        </ListCard>
      ) : (
        form.fields.map((field) => (
          <FormField
            control={control}
            description={field.hint}
            key={field.id}
            kind={settingKey === 'apps.minimumVersions' ? 'reference' : 'amount'}
            label={field.label}
            name={field.id}
          />
        ))
      )}
      <FormField control={control} kind="note" label="Why" name="reason" />
      <Button
        isDisabled={formState.isSubmitting || !formState.isDirty}
        onPress={() => {
          void save();
        }}
      >
        Save
      </Button>
    </View>
  );
}
