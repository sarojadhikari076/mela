'use client';

import { EVENT_TYPES, FEE_MODES, REFUND_POLICIES, type CurrencyCode } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { money, quoteTicket, type FeeSchedule } from '@mela/pricing';
import { FormTextField } from '@mela/ui';
import { useTranslations } from 'next-intl';
import type { Control } from 'react-hook-form';

import { DateTimeField } from '../../shared/forms/date-time-field';
import { FormSelectField, NO_SELECTION } from '../../shared/forms/form-select-field';
import { FormSwitch } from '../../shared/forms/form-switch';
import { TimezoneField } from '../../shared/forms/timezone-field';
import { useFeeSchedules } from '../../shared/plan/plan-provider';

import type { EventFormValues } from './event-form-values';
import { EventPlaceFields, LineupField } from './event-place-fields';

const EXAMPLE_PRICE_MINOR = 2000;

type FieldWords = ReturnType<typeof useTranslations<'eventForm.fields'>>;

/**
 * Worked out by the same code as the real prices, so the example can't drift from them, and in
 * the event's own currency, which is also what this names: a new event's is its organisation's.
 */
function feeExample(
  feeMode: EventFormValues['feeMode'],
  currency: CurrencyCode,
  schedule: FeeSchedule,
  t: FieldWords,
  currencyName: string,
): string {
  const display = (amountMinor: number) => formatMoney(money(amountMinor, currency));
  const { buyerPaysMinor, organiserReceivesMinor } = quoteTicket(
    EXAMPLE_PRICE_MINOR,
    feeMode,
    schedule,
  );

  return t('feeExample', {
    currency: currencyName,
    price: display(EXAMPLE_PRICE_MINOR),
    buyerPays: display(buyerPaysMinor),
    receives: display(organiserReceivesMinor),
  });
}

export type EventFieldsProps = {
  control: Control<EventFormValues>;
  isDisabled: boolean;
};

/** The groups that search Mela's cities, venues and artists, which belong to an organisation. */
export type PlacedFieldsProps = EventFieldsProps & { organizationId: string };

export function EventDetailsFields({ control, isDisabled, organizationId }: PlacedFieldsProps) {
  const t = useTranslations('eventForm.fields');
  const labels = useTranslations('eventLabels');

  return (
    <>
      <FormTextField control={control} name="name" label={t('name')} isDisabled={isDisabled} />
      <FormSelectField
        control={control}
        name="eventType"
        label={t('type')}
        options={EVENT_TYPES.map((value) => ({ value, label: labels(`type.${value}`) }))}
        isDisabled={isDisabled}
      />
      <FormTextField
        control={control}
        name="summary"
        label={t('summary')}
        description={t('summaryHint')}
        isDisabled={isDisabled}
        isRequired={false}
      />
      <FormTextField
        multiline
        control={control}
        name="description"
        label={t('description')}
        isDisabled={isDisabled}
        isRequired={false}
      />
      <LineupField control={control} isDisabled={isDisabled} organizationId={organizationId} />
    </>
  );
}

export function EventScheduleFields({
  control,
  isDisabled,
  organizationId,
  homeTimeZone,
}: PlacedFieldsProps & { homeTimeZone: string }) {
  const t = useTranslations('eventForm.fields');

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
          <DateTimeField
            control={control}
            name="startsAt"
            label={t('starts')}
            isDisabled={isDisabled}
          />
          <DateTimeField
            control={control}
            name="endsAt"
            label={t('ends')}
            isDisabled={isDisabled}
          />
        </div>
      </div>
      <TimezoneField
        control={control}
        homeTimeZone={homeTimeZone}
        isDisabled={isDisabled}
        name="timezone"
      />
      <EventPlaceFields control={control} isDisabled={isDisabled} organizationId={organizationId} />
      <FormTextField
        control={control}
        name="venueAddress"
        label={t('address')}
        autoComplete="street-address"
        isDisabled={isDisabled}
      />
      <FormTextField
        control={control}
        name="city"
        label={t('city')}
        autoComplete="address-level2"
        isDisabled={isDisabled}
      />
    </>
  );
}

export type FeeModeFieldProps = EventFieldsProps & {
  feeMode: EventFormValues['feeMode'];
  currency: CurrencyCode;
};

/** Who pays Mela's fee, with a worked example in the event's own currency. */
export function FeeModeField({ control, isDisabled, feeMode, currency }: FeeModeFieldProps) {
  const t = useTranslations('eventForm.fields');
  const labels = useTranslations('eventLabels');
  const currencies = useTranslations('currencies');
  const feeScheduleFor = useFeeSchedules();

  return (
    <FormSelectField
      control={control}
      description={feeExample(feeMode, currency, feeScheduleFor(currency), t, currencies(currency))}
      isDisabled={isDisabled}
      label={t('melaFee')}
      name="feeMode"
      options={FEE_MODES.map((value) => ({ value, label: labels(`feeMode.${value}`) }))}
    />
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
  const t = useTranslations('eventForm.fields');
  const labels = useTranslations('eventLabels');

  return (
    <>
      <FormTextField
        control={control}
        name="minimumAge"
        label={t('minimumAge')}
        description={t('minimumAgeHint')}
        isDisabled={isDisabled}
        isRequired={false}
      />
      <FormSelectField
        control={control}
        name="refundPolicy"
        label={t('refundPolicy')}
        description={t('refundPolicyHint')}
        options={[
          { value: NO_SELECTION, label: t('choosePolicy') },
          ...REFUND_POLICIES.map((value) => ({ value, label: labels(`refundPolicy.${value}`) })),
        ]}
        isDisabled={isDisabled}
      />
      {refundPolicy === 'CUSTOM' && (
        <FormTextField
          multiline
          control={control}
          name="refundPolicyDetails"
          label={t('ownPolicy')}
          isDisabled={isDisabled}
        />
      )}
      <FeeModeField
        control={control}
        currency={currency}
        feeMode={feeMode}
        isDisabled={isDisabled}
      />
      <FormSwitch
        control={control}
        description={t('listedHint')}
        isDisabled={isDisabled}
        label={t('listed')}
        name="isListed"
      />
    </>
  );
}
