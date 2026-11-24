import { zodResolver } from '@hookform/resolvers/zod';
import {
  canonicalTimeZone,
  createOrganizationSchema,
  includesLine,
  ORGANIZATION_COUNTRIES,
  ORGANIZATION_OFFERS,
  organizationCountrySchema,
  organizationOffersSchema,
  SUPPORTED_CURRENCIES,
  updateOrganizationSchema,
  type Membership,
  type OrganizationOffers,
} from '@mela/contracts';
import { FieldRow } from '@mela/native/ui/form-group';
import { Segment } from '@mela/native/ui/segment';
import { Button } from 'heroui-native';
import { useMemo, useState } from 'react';
import { useController, useForm, type Control } from 'react-hook-form';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';
import { z } from 'zod';

import { useDiscardGuard } from '../../shared/discard-guard';
import { FormField, FormGroup, Notice } from '../../shared/form-parts';
import { SelectField } from '../../shared/select-field';
import { zoneOptions } from '../../shared/zone-options';

const generalSchema = z.object({
  name: createOrganizationSchema.shape.name,
  offers: organizationOffersSchema,
  country: organizationCountrySchema,
  currency: z.enum(SUPPORTED_CURRENCIES),
  timeZone: z.string(),
  supportEmail: updateOrganizationSchema.shape.supportEmail.unwrap(),
  supportPhone: updateOrganizationSchema.shape.supportPhone.unwrap(),
});

const RESOLVER = zodResolver(generalSchema);

export type GeneralValues = z.input<typeof generalSchema>;

/** Why it wasn't saved: tickets still selling, said on what the organisation runs, or anything else. */
export type GeneralProblem = { ticketsStillSelling: true } | { message: string };

export type GeneralFormProps = {
  organisation: Membership;
  /** A published event hasn't ended, so tickets can't be switched off yet (decision 670). */
  isTicketsLocked: boolean;
  /** Only what changed. Null once saved. */
  onSave: (changed: Partial<GeneralValues>) => Promise<GeneralProblem | null>;
};

const valuesOf = (organisation: Membership): GeneralValues => ({
  name: organisation.name,
  offers: organisation.offers,
  country: organisation.country,
  currency: organisation.currency,
  timeZone: organisation.timeZone,
  supportEmail: organisation.supportEmail,
  supportPhone: organisation.supportPhone,
});

type FieldsProps = { control: Control<GeneralValues> };

type OffersFieldProps = FieldsProps & { isTicketsLocked: boolean; error: string | undefined };

/**
 * What the organisation runs. While an event is still to come, a venue alone isn't offered: the
 * line under it says why before anyone tries (decision 903).
 */
function OffersField({ control, isTicketsLocked, error }: OffersFieldProps) {
  const t = useTranslations('offers');
  const {
    field: { value, onChange },
  } = useController({ control, name: 'offers' });
  const offers: OrganizationOffers = value;
  // The one chosen always stays, so the control never shows nothing picked.
  const choices = ORGANIZATION_OFFERS.filter(
    (each) => !isTicketsLocked || each !== 'VENUE' || each === offers,
  );

  return (
    <FieldRow
      description={
        isTicketsLocked
          ? `${t('stillSelling')} ${t('description')}`
          : `${t(`hints.${offers}`)}. ${t('description')}`
      }
      error={error}
      isStacked
      label={t('label')}
    >
      <View className="pb-1 pt-1">
        <Segment
          label={t('label')}
          onChange={onChange}
          options={choices.map((each) => ({ value: each, label: t(`options.${each}`) }))}
          value={offers}
        />
      </View>
    </FieldRow>
  );
}

/** Country, currency and zone, one group (decision 1080): three pickers, each long list searchable, none setting another. */
function PlaceFields({ control }: FieldsProps) {
  const t = useTranslations('orgGeneral');
  const names = useTranslations('countryNames');
  const currencies = useTranslations('currencies');
  const locale = useLocale();
  const country = useController({ control, name: 'country' }).field;
  const currency = useController({ control, name: 'currency' }).field;
  const zone = useController({ control, name: 'timeZone' }).field;
  const countries = useMemo(() => {
    const [first, ...rest] = ORGANIZATION_COUNTRIES.map(({ code }) => ({
      value: code,
      label: names(code),
    }));

    return [first, ...rest.sort((a, b) => a.label.localeCompare(b.label, locale))].filter(
      (option) => option !== undefined,
    );
  }, [names, locale]);
  const zones = useMemo(() => zoneOptions(zone.value), [zone.value]);

  return (
    <FormGroup title={t('placeTitle')}>
      <SelectField
        description={t('countryHint')}
        label={t('country')}
        onChange={country.onChange}
        options={countries}
        value={country.value}
      />
      <SelectField
        description={t('currencyHint')}
        label={t('currency')}
        onChange={currency.onChange}
        options={SUPPORTED_CURRENCIES.map((value) => ({ value, label: currencies(value) }))}
        value={currency.value}
      />
      <SelectField
        description={t('timezoneHint')}
        label={t('timezone')}
        onChange={zone.onChange}
        options={zones}
        value={canonicalTimeZone(zone.value)}
      />
    </FormGroup>
  );
}

/**
 * Settings › Organisation › General (decision 1019), as the dashboard's one form with one save
 * (decision 766): the name, what it runs, its country, currency and zone, and how buyers and
 * families reach it. Only what changed is sent, so each change lands in the activity log alone.
 */
export function GeneralForm({ organisation, isTicketsLocked, onSave }: GeneralFormProps) {
  const t = useTranslations('orgGeneral');
  const offers = useTranslations('offers');
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState, reset, setError } = useForm<GeneralValues>({
    resolver: RESOLVER,
    defaultValues: valuesOf(organisation),
  });
  useDiscardGuard(formState);
  const submit = handleSubmit(async (values) => {
    setProblem(null);

    const changed = Object.fromEntries(
      Object.entries(values).filter(([key]) => key in formState.dirtyFields),
    );
    const answer = await onSave(changed);

    if (answer === null) {
      reset(values);
    } else if ('ticketsStillSelling' in answer) {
      setError('offers', { message: offers('stillSelling') });
    } else {
      setProblem(answer.message);
    }
  });

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormGroup title={t('nameTitle')}>
        <FormField
          control={control}
          description={t('nameHint')}
          kind="organisation"
          label={t('name')}
          name="name"
        />
        <OffersField
          control={control}
          error={formState.errors.offers?.message}
          // Only an organisation selling tickets now can have them held on (decision 903).
          isTicketsLocked={isTicketsLocked && includesLine(organisation.offers, 'tickets')}
        />
      </FormGroup>
      <PlaceFields control={control} />
      <FormGroup footer={t('supportHint')} title={t('contactTitle')}>
        <FormField
          control={control}
          kind="theirEmail"
          label={t('supportEmail')}
          name="supportEmail"
        />
        <FormField control={control} kind="phone" label={t('supportPhone')} name="supportPhone" />
      </FormGroup>
      <Button
        isDisabled={formState.isSubmitting || !formState.isDirty}
        onPress={() => {
          void submit();
        }}
      >
        {formState.isSubmitting ? t('saving') : t('save')}
      </Button>
    </View>
  );
}
