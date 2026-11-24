import { EVENT_TYPES, FEE_MODES, REFUND_POLICIES } from '@mela/contracts';
import { FormGroup } from '@mela/native/ui/form-group';
import { useMemo } from 'react';
import { useController, useWatch, type Control } from 'react-hook-form';
import { useTranslations } from 'use-intl';

import { FormField } from '../../shared/form-parts';
import { SelectField } from '../../shared/select-field';
import { SwitchField } from '../../shared/switch-field';
import { zoneOptions } from '../../shared/zone-options';
import { ZonedWhenField } from '../../shared/zoned-when-field';

import { DEFAULT_LENGTH_MS, type EventOutput, type EventValues } from './event-values';

export type EventControl = Control<EventValues, unknown, EventOutput>;

type FieldsProps = {
  control: EventControl;
  /** A few words over the first card, where the page wants one. */
  title?: string;
};

type BasicsFieldsProps = FieldsProps & {
  /** A new event starts at its name; settings open to be read, the keyboard away. */
  isNew?: boolean;
};

/** What it's called and what kind of event it is, one group of two rows (decision 1080). */
export function BasicsFields({ control, title, isNew = false }: BasicsFieldsProps) {
  const t = useTranslations('eventForm.fields');
  const labels = useTranslations('eventLabels.type');
  const { field } = useController({ control, name: 'eventType' });

  return (
    <FormGroup title={title}>
      <FormField
        autoFocus={isNew}
        control={control}
        kind="itemName"
        label={t('name')}
        name="name"
      />
      <SelectField
        label={t('type')}
        onChange={field.onChange}
        options={EVENT_TYPES.map((value) => ({ value, label: labels(value) }))}
        value={field.value}
      />
    </FormGroup>
  );
}

/** The line in listings and the page's own words, as one group (decision 1080). */
export function DetailsFields({ control, title }: FieldsProps) {
  const t = useTranslations('eventForm.fields');

  return (
    <FormGroup title={title}>
      <FormField
        control={control}
        description={t('summaryHint')}
        isStacked
        kind="itemName"
        label={t('summary')}
        name="summary"
      />
      <FormField control={control} kind="paragraph" label={t('description')} name="description" />
    </FormGroup>
  );
}

/**
 * When and where. The zone comes first, since the start and end are chosen on its clock; the end
 * follows the start, three hours on, until someone sets it (as on the web). The clock and times are
 * one group, the place another (decision 1080).
 */
export function WhereFields({ control, title }: FieldsProps) {
  const t = useTranslations('eventForm.fields');
  const words = useTranslations('eventSetup');
  const form = useTranslations('orgGeneral');
  const zone = useController({ control, name: 'timezone' });
  const starts = useController({ control, name: 'startsAt' });
  const ends = useController({ control, name: 'endsAt' });
  const zones = useMemo(() => zoneOptions(zone.field.value), [zone.field.value]);

  return (
    <>
      <FormGroup title={title}>
        <SelectField
          description={words('whenHint')}
          label={form('timezone')}
          onChange={zone.field.onChange}
          options={zones}
          value={zone.field.value}
        />
        <ZonedWhenField
          error={starts.fieldState.error?.message}
          label={t('starts')}
          onChange={(next) => {
            // The end follows the start while it's empty or still the usual length after it.
            const isFollowing =
              ends.field.value === '' ||
              Date.parse(ends.field.value) - Date.parse(starts.field.value) === DEFAULT_LENGTH_MS;

            starts.field.onChange(next ?? '');

            if (next !== null && isFollowing) {
              ends.field.onChange(new Date(Date.parse(next) + DEFAULT_LENGTH_MS).toISOString());
            }
          }}
          timeZone={zone.field.value}
          value={starts.field.value === '' ? null : starts.field.value}
        />
        <ZonedWhenField
          error={ends.fieldState.error?.message}
          label={t('ends')}
          onChange={(next) => {
            ends.field.onChange(next ?? '');
          }}
          timeZone={zone.field.value}
          value={ends.field.value === '' ? null : ends.field.value}
        />
      </FormGroup>
      <FormGroup>
        <FormField control={control} kind="itemName" label={t('venue')} name="venueName" />
        <FormField control={control} kind="itemName" label={t('address')} name="venueAddress" />
        <FormField control={control} kind="itemName" label={t('city')} name="city" />
      </FormGroup>
    </>
  );
}

type SellingFieldsProps = FieldsProps & { canList: boolean };

/**
 * Its refund policy and age, then who pays Mela's fee and whether it asks to be listed on Mela
 * (decision 1080).
 */
export function SellingFields({ control, canList, title }: SellingFieldsProps) {
  const t = useTranslations('eventForm.fields');
  const labels = useTranslations('eventLabels');
  const policy = useController({ control, name: 'refundPolicy' });
  const fee = useController({ control, name: 'feeMode' });
  const chosenPolicy = useWatch({ control, name: 'refundPolicy' });

  return (
    <>
      <FormGroup title={title}>
        <SelectField
          description={t('refundPolicyHint')}
          label={t('refundPolicy')}
          onChange={policy.field.onChange}
          options={REFUND_POLICIES.map((value) => ({
            value,
            label: labels(`refundPolicy.${value}`),
          }))}
          placeholder={t('choosePolicy')}
          value={policy.field.value ?? null}
        />
        {chosenPolicy === 'CUSTOM' && (
          <FormField
            control={control}
            kind="paragraph"
            label={t('ownPolicy')}
            name="refundPolicyDetails"
          />
        )}
        <FormField
          control={control}
          description={t('minimumAgeHint')}
          kind="count"
          label={t('minimumAge')}
          name="minimumAge"
        />
      </FormGroup>
      <FormGroup>
        {/* Its two answers are sentences, too long for a segmented control. */}
        <SelectField
          label={t('melaFee')}
          onChange={fee.field.onChange}
          options={FEE_MODES.map((value) => ({ value, label: labels(`feeMode.${value}`) }))}
          value={fee.field.value}
        />
        {canList && (
          <SwitchField
            control={control}
            description={t('listedHint')}
            label={t('listed')}
            name="isListed"
          />
        )}
      </FormGroup>
    </>
  );
}
