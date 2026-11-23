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
  TIME_ZONES,
  timeZoneLabel,
  updateOrganizationSchema,
  type Membership,
  type OrganizationOffers,
} from '@mela/contracts';
import { Section } from '@mela/native/ui/section';
import { Segment } from '@mela/native/ui/segment';
import { Button, Description, FieldError, Label } from 'heroui-native';
import { useMemo, useState } from 'react';
import { useController, useForm, type Control } from 'react-hook-form';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';
import { z } from 'zod';

import { FormField, Notice } from '../../shared/form-parts';
import { SelectField } from '../../shared/select-field';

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
    <View className="gap-2">
      <Label>{t('label')}</Label>
      <Segment
        label={t('label')}
        onChange={onChange}
        options={choices.map((each) => ({ value: each, label: t(`options.${each}`) }))}
        value={offers}
      />
      {error === undefined ? (
        <Description>
          {isTicketsLocked
            ? `${t('stillSelling')} ${t('description')}`
            : `${t(`hints.${offers}`)}. ${t('description')}`}
        </Description>
      ) : (
        <FieldError isInvalid>{error}</FieldError>
      )}
    </View>
  );
}

/** Country, currency and zone: three pickers, each long list searchable, none setting another. */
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
  // The zone stored stays listed even where it's outside the fixed list, first, so it never blanks.
  const zones = useMemo(
    () =>
      [...new Set([canonicalTimeZone(zone.value), ...TIME_ZONES])].map((id) => ({
        value: id,
        label: timeZoneLabel(id),
      })),
    [zone.value],
  );

  return (
    <>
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
    </>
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
    <View className="gap-6">
      {problem !== null && <Notice status="danger" title={problem} />}
      <Section title={t('nameTitle')}>
        <View className="gap-5">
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
        </View>
      </Section>
      <Section title={t('placeTitle')}>
        <View className="gap-5">
          <PlaceFields control={control} />
        </View>
      </Section>
      <Section footer={t('supportHint')} title={t('contactTitle')}>
        <View className="gap-5">
          <FormField
            control={control}
            kind="theirEmail"
            label={t('supportEmail')}
            name="supportEmail"
          />
          <FormField control={control} kind="phone" label={t('supportPhone')} name="supportPhone" />
        </View>
      </Section>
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
