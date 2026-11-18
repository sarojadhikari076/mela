'use client';

import { Form, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, organizationsControllerUpdate } from '@mela/api-client';
import {
  createOrganizationSchema,
  organizationCountrySchema,
  organizationOffersSchema,
  SUPPORTED_CURRENCIES,
  updateOrganizationSchema,
  type Membership,
} from '@mela/contracts';
import { FormTextField } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { useResolver } from '../../lib/browser/use-resolver';
import { CountryField } from '../../shared/forms/country-field';
import { FormSelectField } from '../../shared/forms/form-select-field';
import { OffersField } from '../../shared/forms/offers-field';
import { SaveBar } from '../../shared/forms/save-bar';
import { TimezoneField } from '../../shared/forms/timezone-field';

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

type GeneralValues = z.input<typeof generalSchema>;

type GeneralSettingsFormProps = { organization: Membership };

const valuesOf = (organization: Membership): GeneralValues => ({
  name: organization.name,
  offers: organization.offers,
  country: organization.country,
  currency: organization.currency,
  timeZone: organization.timeZone,
  supportEmail: organization.supportEmail,
  supportPhone: organization.supportPhone,
});

/**
 * Settings › General as one form with one save bar (decision 766), in place of a Save button per
 * field. Only what changed is sent, so each change lands in the activity log on its own.
 */
export function GeneralSettingsForm({ organization }: GeneralSettingsFormProps) {
  const t = useTranslations('settings.general');
  const offers = useTranslations('offers');
  const currencies = useTranslations('currencies');
  const sayProblem = useProblem();
  const router = useRouter();
  const [problem, setProblem] = useState<string | null>(null);
  const { control, formState, handleSubmit, reset, setError } = useForm<GeneralValues>({
    resolver: useResolver(RESOLVER),
    defaultValues: valuesOf(organization),
    mode: 'onTouched',
  });
  const country = useWatch({ control, name: 'country' });

  async function save(values: GeneralValues) {
    setProblem(null);

    const changed = Object.fromEntries(
      Object.entries(values).filter(([key]) => key in formState.dirtyFields),
    );
    const result = await attempt(() =>
      organizationsControllerUpdate({
        client: browserApi,
        path: { orgId: organization.id },
        body: changed,
      }),
    );

    if (!result.ok) {
      if (result.code === 'TICKETS_STILL_SELLING') {
        setError('offers', { message: offers('stillSelling') });
      }

      setProblem(sayProblem(result));
      return;
    }

    reset(values);
    toast.success(t('saved'));
    router.refresh();
  }

  return (
    <Form
      className="flex flex-col gap-5"
      validationBehavior="aria"
      onSubmit={(submitEvent) => void handleSubmit(save)(submitEvent)}
    >
      <FormTextField control={control} description={t('nameHint')} label={t('name')} name="name" />
      <OffersField
        control={control}
        description={offers('description')}
        label={offers('label')}
        name="offers"
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <CountryField
          control={control}
          currencyName={(code) => currencies(code)}
          hint={t('countryHint')}
          name="country"
          value={country}
        />
        <FormSelectField
          control={control}
          description={t('currencyHint')}
          label={t('currency')}
          name="currency"
          options={SUPPORTED_CURRENCIES.map((value) => ({ value, label: currencies(value) }))}
        />
      </div>
      <TimezoneField control={control} homeTimeZone={organization.timeZone} name="timeZone" />
      <div className="grid gap-5 sm:grid-cols-2">
        <FormTextField
          autoComplete="email"
          control={control}
          description={t('supportHint')}
          isRequired={false}
          label={t('supportEmail')}
          name="supportEmail"
          type="email"
        />
        <FormTextField
          autoComplete="tel"
          control={control}
          description={t('supportHint')}
          inputMode="tel"
          isRequired={false}
          label={t('supportPhone')}
          name="supportPhone"
          type="tel"
        />
      </div>
      <SaveBar
        isDirty={formState.isDirty}
        isPending={formState.isSubmitting}
        problem={problem}
        onDiscard={() => {
          setProblem(null);
          reset(valuesOf(organization));
        }}
      />
    </Form>
  );
}
