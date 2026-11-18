'use client';

import { Label, Tag, TagGroup } from '@heroui/react';
import { EVENT_TYPES } from '@mela/contracts';
import { FormTextField } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { Controller, type Control } from 'react-hook-form';

import type { EventFormValues } from '../event-form-values';

/** "Something else" is what no choice means, so it isn't a chip of its own. */
const KINDS = EVENT_TYPES.filter((kind) => kind !== 'OTHER');

type BasicsStepProps = { control: Control<EventFormValues> };

/** What it's called, and optionally what kind of night it is, as chips rather than a list. */
export function BasicsStep({ control }: BasicsStepProps) {
  const t = useTranslations('eventForm.fields');
  const labels = useTranslations('eventLabels');
  const words = useTranslations('newEvent');

  return (
    <>
      <FormTextField control={control} label={t('name')} name="name" />
      <Controller
        control={control}
        name="eventType"
        render={({ field }) => (
          <TagGroup
            selectedKeys={field.value === 'OTHER' ? [] : [field.value]}
            selectionMode="single"
            onSelectionChange={(keys) => {
              const [kind] = keys === 'all' ? [] : [...keys];

              field.onChange(typeof kind === 'string' ? kind : 'OTHER');
            }}
          >
            <Label>{words('kind')}</Label>
            <TagGroup.List className="flex flex-wrap gap-2">
              {KINDS.map((kind) => (
                <Tag key={kind} className="whitespace-nowrap" id={kind}>
                  {labels(`type.${kind}`)}
                </Tag>
              ))}
            </TagGroup.List>
          </TagGroup>
        )}
      />
    </>
  );
}
