'use client';

import { Megaphone } from '@gravity-ui/icons';
import { Button, Form, Spinner } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { platformAnnouncementsControllerPublish } from '@mela/api-client';
import {
  ANNOUNCEMENT_AUDIENCES,
  ANNOUNCEMENT_SEVERITIES,
  announcementFieldsSchema,
  CURRENCY_NAMES,
  SUPPORTED_CURRENCIES,
} from '@mela/contracts';
import { HOME_TIME_ZONE } from '@mela/i18n';
import { FormSheet, FormTextField, Problem } from '@mela/ui';
import { useState } from 'react';
import { useForm, useWatch, type Control } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { useResolver } from '../../lib/browser/use-resolver';
import { wallClockToInstant } from '../../lib/event-times';
import { DateTimeField } from '../../shared/forms/date-time-field';
import {
  FormMultiSelectField,
  type MultiSelectOption,
} from '../../shared/forms/form-multi-select-field';
import { FormSelectField } from '../../shared/forms/form-select-field';

import { run, useDone } from './use-staff-action';

/** The contract's own fields, with times as the console's wall clock and choices as text. */
const formSchema = announcementFieldsSchema
  .extend({
    startsAt: z.string().min(1, 'Choose when it starts'),
    endsAt: z.string().min(1, 'Choose when it ends'),
    currency: z.string(),
    organizationIds: z.array(z.string()),
  })
  .refine(({ startsAt, endsAt }) => endsAt > startsAt, {
    path: ['endsAt'],
    message: 'End it after it starts',
  });

const RESOLVER = zodResolver(formSchema);

type AnnouncementValues = z.infer<typeof formSchema>;

const SEVERITY_LABELS = { INFO: 'Note', WARNING: 'Warning', CRITICAL: 'Urgent' } as const;
const AUDIENCE_LABELS = {
  EVERYONE: 'Every organiser',
  CURRENCY: 'Organisers selling in one currency',
  ORGANIZATIONS: 'Chosen organisations',
} as const;

const instant = (wallClock: string) => wallClockToInstant(wallClock, HOME_TIME_ZONE);

type AudienceFieldsProps = {
  audience: AnnouncementValues['audience'];
  control: Control<AnnouncementValues>;
  organizations: readonly MultiSelectOption[];
};

/** The currency or the organisations a notice goes to, asked only for the audience that needs it. */
function AudienceFields({ audience, control, organizations }: AudienceFieldsProps) {
  return (
    <>
      {audience === 'CURRENCY' && (
        <FormSelectField
          control={control}
          name="currency"
          label="Currency"
          options={SUPPORTED_CURRENCIES.map((value) => ({ value, label: CURRENCY_NAMES[value] }))}
        />
      )}
      {audience === 'ORGANIZATIONS' && (
        <FormMultiSelectField
          control={control}
          name="organizationIds"
          label="Organisations"
          placeholder="Choose organisations"
          options={organizations}
        />
      )}
    </>
  );
}

export type AnnouncementFormProps = {
  organizations: readonly MultiSelectOption[];
  onClose: () => void;
};

/** A notice to organisers, in both languages, for a stretch of time (decision 500). */
export function AnnouncementForm({ organizations, onClose }: AnnouncementFormProps) {
  const done = useDone();
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<AnnouncementValues>({
    resolver: useResolver(RESOLVER),
    defaultValues: {
      titleEn: '',
      bodyEn: '',
      titleNe: '',
      bodyNe: '',
      severity: 'INFO',
      audience: 'EVERYONE',
      currency: '',
      organizationIds: [],
      startsAt: '',
      endsAt: '',
      reason: '',
    },
    mode: 'onTouched',
  });
  const audience = useWatch({ control, name: 'audience' });

  async function save({ currency, organizationIds, ...values }: AnnouncementValues) {
    setProblem(null);

    const failure = await run(() =>
      platformAnnouncementsControllerPublish({
        client: browserApi,
        body: {
          ...values,
          startsAt: instant(values.startsAt),
          endsAt: instant(values.endsAt),
          ...(values.audience === 'CURRENCY' && {
            currency: SUPPORTED_CURRENCIES.find((code) => code === currency),
          }),
          ...(values.audience === 'ORGANIZATIONS' && { organizationIds }),
        },
      }),
    );

    if (failure) {
      setProblem(failure);
    } else {
      onClose();
      done(`“${values.titleEn}” is published`);
    }
  }

  return (
    <FormSheet title="New notice to organisers" onClose={onClose}>
      <Form
        className="flex flex-col gap-4"
        validationBehavior="aria"
        onSubmit={(event) => void handleSubmit(save)(event)}
      >
        {problem && <Problem message={problem} />}
        <FormTextField control={control} name="titleEn" label="Title in English" />
        <FormTextField control={control} multiline name="bodyEn" label="Message in English" />
        <FormTextField control={control} name="titleNe" label="Title in Nepali" />
        <FormTextField control={control} multiline name="bodyNe" label="Message in Nepali" />
        <FormSelectField
          control={control}
          name="severity"
          label="How loud"
          options={ANNOUNCEMENT_SEVERITIES.map((value) => ({
            value,
            label: SEVERITY_LABELS[value],
          }))}
        />
        <FormSelectField
          control={control}
          name="audience"
          label="Who sees it"
          options={ANNOUNCEMENT_AUDIENCES.map((value) => ({
            value,
            label: AUDIENCE_LABELS[value],
          }))}
        />
        <AudienceFields audience={audience} control={control} organizations={organizations} />
        <DateTimeField control={control} name="startsAt" label="Shows from" description="UK time" />
        <DateTimeField control={control} name="endsAt" label="Until" description="UK time" />
        <FormTextField
          control={control}
          multiline
          name="reason"
          label="Why?"
          description="The platform log keeps it."
        />
        <Button fullWidth type="submit" isPending={formState.isSubmitting}>
          {({ isPending }) => (
            <>
              {isPending ? <Spinner color="current" size="sm" /> : <Megaphone aria-hidden />}
              Publish
            </>
          )}
        </Button>
      </Form>
    </FormSheet>
  );
}
