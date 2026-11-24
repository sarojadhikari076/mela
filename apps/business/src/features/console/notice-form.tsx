import {
  ANNOUNCEMENT_SEVERITIES,
  createAnnouncementSchema,
  SUPPORTED_CURRENCIES,
  type CreateAnnouncement,
  type CurrencyCode,
} from '@mela/contracts';
import { HOME_TIME_ZONE } from '@mela/i18n';
import { FormGroup } from '@mela/native/ui/form-group';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { useController, useForm, useWatch, type Control } from 'react-hook-form';
import { View } from 'react-native';

import { useDiscardGuard } from '../../shared/discard-guard';
import { ChoiceField, FormField, Notice } from '../../shared/form-parts';
import { ZonedWhenField } from '../../shared/zoned-when-field';

export type NoticeFormProps = {
  /** Null once published, else why not. */
  onPublish: (input: CreateAnnouncement) => Promise<string | null>;
};

type Values = {
  titleEn: string;
  bodyEn: string;
  titleNe: string;
  bodyNe: string;
  severity: CreateAnnouncement['severity'];
  audience: 'EVERYONE' | 'CURRENCY';
  currency: CurrencyCode;
  startsAt: string | null;
  endsAt: string | null;
  reason: string;
};

const WEEK_MS = 7 * 24 * 3_600_000;

const SEVERITY_LABELS = { INFO: 'Information', WARNING: 'Warning', CRITICAL: 'Critical' } as const;

type WhenGroupProps = { control: Control<Values> };

/** When it shows: from and until, on Nepal's clock (decision 1080). */
function WhenGroup({ control }: WhenGroupProps) {
  const starts = useController({ control, name: 'startsAt' });
  const ends = useController({ control, name: 'endsAt' });

  return (
    <FormGroup title="When">
      <ZonedWhenField
        label="Shows from"
        onChange={starts.field.onChange}
        timeZone={HOME_TIME_ZONE}
        value={starts.field.value}
      />
      <ZonedWhenField
        error={ends.fieldState.error?.message}
        label="Until"
        onChange={ends.field.onChange}
        timeZone={HOME_TIME_ZONE}
        value={ends.field.value}
      />
    </FormGroup>
  );
}

/**
 * A notice on organisers' dashboards and in Mela Business (decision 1032): its words in English and
 * Nepali, how serious it is, who sees it (everyone, or those selling in one currency), when it
 * shows, and the reason the log keeps, in groups of rows (decision 1080). The API's own rules
 * check it.
 */
export function NoticeForm({ onPublish }: NoticeFormProps) {
  const [problem, setProblem] = useState<string | null>(null);
  // Now and a week on, read once as the form opens rather than on every render.
  const [opening] = useState(() => {
    const now = Date.now();

    return { startsAt: new Date(now).toISOString(), endsAt: new Date(now + WEEK_MS).toISOString() };
  });
  const { control, handleSubmit, formState, setError } = useForm<Values>({
    defaultValues: {
      titleEn: '',
      bodyEn: '',
      titleNe: '',
      bodyNe: '',
      severity: 'INFO',
      audience: 'EVERYONE',
      currency: 'NPR',
      startsAt: opening.startsAt,
      endsAt: opening.endsAt,
      reason: '',
    },
  });
  useDiscardGuard(formState);
  const audience = useWatch({ control, name: 'audience' });
  const publish = handleSubmit(async ({ audience: who, currency, startsAt, endsAt, ...words }) => {
    setProblem(null);

    const parsed = createAnnouncementSchema.safeParse({
      ...words,
      audience: who,
      currency: who === 'CURRENCY' ? currency : undefined,
      startsAt: startsAt ?? '',
      endsAt: endsAt ?? '',
    });

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        setError(String(issue.path[0]) as keyof Values, { message: issue.message });
      }

      return;
    }

    setProblem(await onPublish(parsed.data));
  });

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormGroup title="In English">
        <FormField control={control} kind="itemName" label="Title in English" name="titleEn" />
        <FormField control={control} kind="paragraph" label="Message in English" name="bodyEn" />
      </FormGroup>
      <FormGroup title="In Nepali">
        <FormField control={control} kind="itemName" label="Title in Nepali" name="titleNe" />
        <FormField control={control} kind="paragraph" label="Message in Nepali" name="bodyNe" />
      </FormGroup>
      <FormGroup title="Who sees it">
        <ChoiceField
          control={control}
          label="How serious"
          name="severity"
          options={ANNOUNCEMENT_SEVERITIES.map((value) => ({
            value,
            label: SEVERITY_LABELS[value],
          }))}
        />
        <ChoiceField
          control={control}
          label="Who sees it"
          name="audience"
          options={[
            { value: 'EVERYONE', label: 'Everyone' },
            { value: 'CURRENCY', label: 'One currency' },
          ]}
        />
        {audience === 'CURRENCY' && (
          <ChoiceField
            control={control}
            label="Those selling in"
            name="currency"
            options={SUPPORTED_CURRENCIES.map((value) => ({ value, label: value }))}
          />
        )}
      </FormGroup>
      <WhenGroup control={control} />
      <FormGroup footer="The log keeps it.">
        <FormField control={control} kind="note" label="Why" name="reason" />
      </FormGroup>
      <Button
        isDisabled={formState.isSubmitting}
        onPress={() => {
          void publish();
        }}
      >
        Publish notice
      </Button>
    </View>
  );
}
