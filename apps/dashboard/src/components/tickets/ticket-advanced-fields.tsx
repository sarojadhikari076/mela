'use client';

import { Disclosure } from '@heroui/react';
import { FormTextField } from '@mela/ui';
import { useTranslations } from 'next-intl';
import type { Control } from 'react-hook-form';

import { DateTimeField } from '../../shared/forms/date-time-field';

import type { TicketFormValues } from './ticket-form';

export type TicketAdvancedFieldsProps = {
  control: Control<TicketFormValues>;
  isExpanded: boolean;
  onExpandedChange: (isExpanded: boolean) => void;
};

/**
 * The settings most tickets never change, folded away: how many one order may take, a minimum age,
 * and the window a ticket admits someone for. The drawer opens this by itself when one of these
 * fields has an error, so a refusal is never hidden behind a closed section.
 */
export function TicketAdvancedFields({
  control,
  isExpanded,
  onExpandedChange,
}: TicketAdvancedFieldsProps) {
  const t = useTranslations('ticketDrawer.advanced');

  return (
    <Disclosure isExpanded={isExpanded} onExpandedChange={onExpandedChange}>
      <Disclosure.Heading>
        <Disclosure.Trigger>
          {t('heading')}
          <Disclosure.Indicator />
        </Disclosure.Trigger>
      </Disclosure.Heading>
      <Disclosure.Content>
        <Disclosure.Body className="flex flex-col gap-4 pt-4">
          <div className="grid grid-cols-2 gap-4">
            <FormTextField control={control} name="minPerOrder" label={t('minPerOrder')} />
            <FormTextField control={control} name="maxPerOrder" label={t('maxPerOrder')} />
          </div>
          <FormTextField
            control={control}
            name="minimumAge"
            label={t('minimumAge')}
            isRequired={false}
            description={t('minimumAgeHint')}
          />
          <DateTimeField
            control={control}
            name="validFrom"
            label={t('entryFrom')}
            isRequired={false}
            description={t('entryFromHint')}
          />
          <DateTimeField
            control={control}
            name="validUntil"
            label={t('entryUntil')}
            isRequired={false}
          />
        </Disclosure.Body>
      </Disclosure.Content>
    </Disclosure>
  );
}
