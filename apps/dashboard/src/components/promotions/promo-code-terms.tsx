'use client';

import type { PromoDiscountType, TicketTypeView } from '@ticketpulse/contracts';
import { FormTextField } from '@ticketpulse/ui';
import type { Control } from 'react-hook-form';

import { DateTimeField } from '../../shared/forms/date-time-field';
import { FormMultiSelectField } from '../../shared/forms/form-multi-select-field';
import { FormSelectField } from '../../shared/forms/form-select-field';
import { FormSwitch } from '../../shared/forms/form-switch';

import { TYPE_OPTIONS, type FormValues } from './promo-code-form';

export type PromoCodeTermsProps = {
  control: Control<FormValues>;
  discountType: PromoDiscountType;
  /** A batch sets uses per code rather than in total. */
  isBatch: boolean;
  /** A code that has been used keeps its discount, so only its limits can still change. */
  isLocked: boolean;
  tickets: TicketTypeView[];
};

/**
 * The terms a code runs on, which are the same for one code and for a batch: the discount, which
 * tickets it applies to, when it runs, how many times it may be used, and whether it is on.
 */
export function PromoCodeTerms({
  control,
  discountType,
  isBatch,
  isLocked,
  tickets,
}: PromoCodeTermsProps) {
  return (
    <>
      {!isLocked && (
        <FormSelectField
          control={control}
          name="discountType"
          label="Discount"
          options={TYPE_OPTIONS}
        />
      )}
      <FormTextField
        control={control}
        name="value"
        label={discountType === 'PERCENT' ? 'Percentage off' : 'Amount off each ticket (£)'}
        isDisabled={isLocked}
      />
      <FormMultiSelectField
        control={control}
        name="ticketTypeIds"
        label="Applies to"
        placeholder="Every ticket"
        description="Choose none for every ticket."
        options={tickets.map(({ id, name }) => ({ value: id, label: name }))}
      />
      <DateTimeField control={control} name="startsAt" label="Starts" isRequired={false} />
      <DateTimeField control={control} name="endsAt" label="Ends" isRequired={false} />
      <FormTextField
        control={control}
        name="maxUses"
        label={isBatch ? 'Uses of each code' : 'Total uses'}
        description="One use is one order. Leave empty for no limit."
        isRequired={false}
      />
      <FormTextField
        control={control}
        name="maxPerCustomer"
        label="Uses per customer"
        description="Counted by email address. Leave empty for no limit."
        isRequired={false}
      />
      <FormSwitch
        control={control}
        name="isActive"
        label="Active"
        description="Pause a code to stop it working without losing it."
      />
    </>
  );
}
