'use client';

import {
  CURRENCY_NAMES,
  EVENT_TYPES,
  FEE_MODES,
  REFUND_POLICIES,
  type CurrencyCode,
} from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { feeScheduleFor, money, quoteTicket } from '@mela/pricing';
import { FormTextField } from '@mela/ui';
import type { Control } from 'react-hook-form';

import {
  EVENT_TYPE_LABELS,
  FEE_MODE_LABELS,
  REFUND_POLICY_LABELS,
} from '../../lib/labels/event-status';
import { DateTimeField } from '../../shared/forms/date-time-field';
import { FormSelectField, NO_SELECTION } from '../../shared/forms/form-select-field';
import { FormSwitch } from '../../shared/forms/form-switch';
import { TimezoneField } from '../../shared/forms/timezone-field';

import type { EventFormValues } from './event-form-values';

const EVENT_TYPE_OPTIONS = EVENT_TYPES.map((value) => ({
  value,
  label: EVENT_TYPE_LABELS[value],
}));

const REFUND_OPTIONS = [
  { value: NO_SELECTION, label: 'Choose a policy' },
  ...REFUND_POLICIES.map((value) => ({ value, label: REFUND_POLICY_LABELS[value] })),
];

const FEE_OPTIONS = FEE_MODES.map((value) => ({ value, label: FEE_MODE_LABELS[value] }));

const EXAMPLE_PRICE_MINOR = 2000;

/**
 * Worked out by the same code as the real prices, so the example can't drift from them, and in
 * the event's own currency, which is also what this names: a new event's is its organisation's.
 */
function feeExample(feeMode: EventFormValues['feeMode'], currency: CurrencyCode): string {
  const display = (amountMinor: number) => formatMoney(money(amountMinor, currency));
  const { buyerPaysMinor, organiserReceivesMinor } = quoteTicket(
    EXAMPLE_PRICE_MINOR,
    feeMode,
    feeScheduleFor(currency),
  );

  return `Prices are in ${CURRENCY_NAMES[currency]}. On a ${display(EXAMPLE_PRICE_MINOR)} ticket, buyers pay ${display(buyerPaysMinor)} and you receive ${display(organiserReceivesMinor)}, before any payment processing fee. A change only affects future sales.`;
}

export type EventFieldsProps = {
  control: Control<EventFormValues>;
  isDisabled: boolean;
};

export function EventDetailsFields({ control, isDisabled }: EventFieldsProps) {
  return (
    <>
      <FormTextField control={control} name="name" label="Event name" isDisabled={isDisabled} />
      <FormSelectField
        control={control}
        name="eventType"
        label="Type of event"
        options={EVENT_TYPE_OPTIONS}
        isDisabled={isDisabled}
      />
      <FormTextField
        control={control}
        name="summary"
        label="Summary"
        description="One line for listings and search results."
        isDisabled={isDisabled}
        isRequired={false}
      />
      <FormTextField
        multiline
        control={control}
        name="description"
        label="Description"
        isDisabled={isDisabled}
        isRequired={false}
      />
    </>
  );
}

export function EventScheduleFields({ control, isDisabled }: EventFieldsProps) {
  return (
    <>
      {/*
        Two date fields side by side need about 620px between them, so the card is asked, not
        the **window**: inside a card on the settings tab the window is 300px or more wider than
        the card, so a window breakpoint puts the pair in columns too narrow for them, and since
        the field group is `overflow: hidden` the first thing to go is the calendar button at the
        right-hand end. Doc 04, "Layout across devices".
      */}
      <div className="@container/dates">
        {/* The query sits on a child, never on the container itself: an element cannot ask its own
            width and then change it, which is the loop doc 04 warns about -- and asking it to
            leaves the pair stacked at every width. */}
        <div className="grid gap-4 @medium/dates:grid-cols-2">
          <DateTimeField control={control} name="startsAt" label="Starts" isDisabled={isDisabled} />
          <DateTimeField control={control} name="endsAt" label="Ends" isDisabled={isDisabled} />
        </div>
      </div>
      <TimezoneField control={control} name="timezone" isDisabled={isDisabled} />
      <FormTextField control={control} name="venueName" label="Venue" isDisabled={isDisabled} />
      <FormTextField
        control={control}
        name="venueAddress"
        label="Address"
        autoComplete="street-address"
        isDisabled={isDisabled}
      />
      <FormTextField
        control={control}
        name="city"
        label="City"
        autoComplete="address-level2"
        isDisabled={isDisabled}
      />
    </>
  );
}

export type EventRulesFieldsProps = EventFieldsProps & {
  refundPolicy: EventFormValues['refundPolicy'];
  feeMode: EventFormValues['feeMode'];
  currency: CurrencyCode;
};

export function EventRulesFields({
  control,
  isDisabled,
  refundPolicy,
  feeMode,
  currency,
}: EventRulesFieldsProps) {
  return (
    <>
      <FormTextField
        control={control}
        name="minimumAge"
        label="Minimum age"
        description="Leave empty for all ages."
        isDisabled={isDisabled}
        isRequired={false}
      />
      <FormSelectField
        control={control}
        name="refundPolicy"
        label="Refund policy"
        description="Buyers see this before they pay. You must refund everyone if you cancel."
        options={REFUND_OPTIONS}
        isDisabled={isDisabled}
      />
      {refundPolicy === 'CUSTOM' && (
        <FormTextField
          multiline
          control={control}
          name="refundPolicyDetails"
          label="Your refund policy"
          isDisabled={isDisabled}
        />
      )}
      <FormSelectField
        control={control}
        name="feeMode"
        label="Mela fee"
        description={feeExample(feeMode, currency)}
        options={FEE_OPTIONS}
        isDisabled={isDisabled}
      />
      <FormSwitch
        control={control}
        description="Off by default. Your event's own link always works, whether it's listed or not. Turning this on asks Mela to list it; we check each one first."
        isDisabled={isDisabled}
        label="List this event on Mela"
        name="isListed"
      />
    </>
  );
}
