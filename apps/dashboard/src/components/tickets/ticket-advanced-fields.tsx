'use client';

import { Disclosure } from '@heroui/react';
import { FormTextField } from '@ticketpulse/ui';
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
  return (
    <Disclosure isExpanded={isExpanded} onExpandedChange={onExpandedChange}>
      <Disclosure.Heading>
        <Disclosure.Trigger>
          Order limits, age and entry times
          <Disclosure.Indicator />
        </Disclosure.Trigger>
      </Disclosure.Heading>
      <Disclosure.Content>
        <Disclosure.Body className="flex flex-col gap-4 pt-4">
          <div className="grid grid-cols-2 gap-4">
            <FormTextField control={control} name="minPerOrder" label="Minimum per order" />
            <FormTextField control={control} name="maxPerOrder" label="Maximum per order" />
          </div>
          <FormTextField
            control={control}
            name="minimumAge"
            label="Minimum age"
            isRequired={false}
            description="Buyers confirm this at checkout, and the door can check it."
          />
          <DateTimeField
            control={control}
            name="validFrom"
            label="Entry from"
            isRequired={false}
            description="For day passes. Shown on the ticket and in the dashboard. The scanner does not refuse a ticket outside its window yet, so use gates for that."
          />
          <DateTimeField
            control={control}
            name="validUntil"
            label="Entry until"
            isRequired={false}
          />
        </Disclosure.Body>
      </Disclosure.Content>
    </Disclosure>
  );
}
