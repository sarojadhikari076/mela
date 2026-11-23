import { EVENT_TYPES, FEE_MODES, REFUND_POLICIES } from '@mela/contracts';
import { Description, Label, Switch } from 'heroui-native';
import { useMemo } from 'react';
import { useController, useWatch, type Control } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { FormField } from '../../shared/form-parts';
import { SelectField } from '../../shared/select-field';
import { zoneOptions } from '../../shared/zone-options';
import { ZonedWhenField } from '../../shared/zoned-when-field';

import { DEFAULT_LENGTH_MS, type EventOutput, type EventValues } from './event-values';

export type EventControl = Control<EventValues, unknown, EventOutput>;

type FieldsProps = { control: EventControl };

type BasicsFieldsProps = FieldsProps & {
  /** A new event starts at its name; settings open to be read, the keyboard away. */
  isNew?: boolean;
};

/** What it's called and what kind of event it is. */
export function BasicsFields({ control, isNew = false }: BasicsFieldsProps) {
  const t = useTranslations('eventForm.fields');
  const labels = useTranslations('eventLabels.type');
  const { field } = useController({ control, name: 'eventType' });

  return (
    <>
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
    </>
  );
}

/** The line in listings and the page's own words. */
export function DetailsFields({ control }: FieldsProps) {
  const t = useTranslations('eventForm.fields');

  return (
    <>
      <FormField
        control={control}
        description={t('summaryHint')}
        kind="itemName"
        label={t('summary')}
        name="summary"
      />
      <FormField control={control} kind="paragraph" label={t('description')} name="description" />
    </>
  );
}

/**
 * When and where. The zone comes first, since the start and end are chosen on its clock; the end
 * follows the start, three hours on, until someone sets it (as on the web).
 */
export function WhereFields({ control }: FieldsProps) {
  const t = useTranslations('eventForm.fields');
  const words = useTranslations('eventSetup');
  const form = useTranslations('orgGeneral');
  const zone = useController({ control, name: 'timezone' });
  const starts = useController({ control, name: 'startsAt' });
  const ends = useController({ control, name: 'endsAt' });
  const zones = useMemo(() => zoneOptions(zone.field.value), [zone.field.value]);

  return (
    <>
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
      <FormField control={control} kind="itemName" label={t('venue')} name="venueName" />
      <FormField control={control} kind="itemName" label={t('address')} name="venueAddress" />
      <FormField control={control} kind="itemName" label={t('city')} name="city" />
    </>
  );
}

type SellingFieldsProps = FieldsProps & { canList: boolean };

/** Its refund policy, age, who pays Mela's fee, and whether it asks to be listed on Mela. */
export function SellingFields({ control, canList }: SellingFieldsProps) {
  const t = useTranslations('eventForm.fields');
  const labels = useTranslations('eventLabels');
  const policy = useController({ control, name: 'refundPolicy' });
  const fee = useController({ control, name: 'feeMode' });
  const listed = useController({ control, name: 'isListed' });
  const chosenPolicy = useWatch({ control, name: 'refundPolicy' });

  return (
    <>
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
      {/* Its two answers are sentences, too long for a segmented control. */}
      <SelectField
        label={t('melaFee')}
        onChange={fee.field.onChange}
        options={FEE_MODES.map((value) => ({ value, label: labels(`feeMode.${value}`) }))}
        value={fee.field.value}
      />
      {canList && (
        <View className="flex-row items-center gap-3">
          <View className="flex-1 gap-1">
            <Label>{t('listed')}</Label>
            <Description>{t('listedHint')}</Description>
          </View>
          <Switch
            accessibilityLabel={t('listed')}
            isSelected={listed.field.value}
            onSelectedChange={listed.field.onChange}
          />
        </View>
      )}
    </>
  );
}
