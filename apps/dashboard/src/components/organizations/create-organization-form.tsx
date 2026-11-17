'use client';

import { Plus } from '@gravity-ui/icons';
import { Form } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, organizationsControllerCreate } from '@mela/api-client';
import {
  createOrganizationSchema,
  ORGANIZATION_SLUG_MAX_LENGTH,
  organizationOffersSchema,
  SUPPORTED_CURRENCIES,
  toCurrencyCode,
  toSlug,
} from '@mela/contracts';
import { FormTextField, Problem, PendingButton } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';

import { authClient } from '../../lib/browser/auth-client';
import { browserApi } from '../../lib/browser/browser-api';
import { useAuthCalls } from '../../lib/browser/use-auth-calls';
import { useProblem } from '../../lib/browser/use-problem';
import { useResolver } from '../../lib/browser/use-resolver';
import { FormSelectField, NO_SELECTION } from '../../shared/forms/form-select-field';
import { OffersField } from '../../shared/forms/offers-field';

/**
 * The currency starts unchosen and has to be picked, rather than starting at pounds: it is where
 * the Stripe account opens, and an account can't move country once it's open (decision 433).
 */
const createFormSchema = createOrganizationSchema.extend({
  // Chosen on the form, which starts at tickets, rather than left to the API's default.
  offers: organizationOffersSchema,
  currency: z
    .string()
    .refine((value) => SUPPORTED_CURRENCIES.some((code) => code === value), 'Choose a currency'),
});

const RESOLVER = zodResolver(createFormSchema);

type CreateFormValues = z.infer<typeof createFormSchema>;

export function CreateOrganizationForm() {
  const t = useTranslations('organisation');
  const sayProblem = useProblem();
  const names = useTranslations('currencies');
  const offers = useTranslations('offers');
  const { runAuthCall } = useAuthCalls();
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState, setError, setValue } = useForm<CreateFormValues>({
    resolver: useResolver(RESOLVER),
    // Tickets first, as every organisation before venues was (decision 670).
    defaultValues: { name: '', slug: '', currency: NO_SELECTION, offers: 'TICKETS' },
    mode: 'onTouched',
  });
  const slug = useWatch({ control, name: 'slug' });
  const currency = useWatch({ control, name: 'currency' });

  // Rupees first: Nepal is where most organisers are (decision 426).
  const currencyOptions = [
    { value: NO_SELECTION, label: t('currencyChoose') },
    ...SUPPORTED_CURRENCIES.toSorted(
      (first, second) => Number(second === 'NPR') - Number(first === 'NPR'),
    ).map((value) => ({ value, label: names(value) })),
  ];

  async function create(values: CreateFormValues) {
    setFormError(null);

    const body = { ...values, currency: toCurrencyCode(values.currency) };
    const result = await attempt(() => organizationsControllerCreate({ client: browserApi, body }));

    if (!result.ok && result.status === 409) {
      setError('slug', { message: t('slugTaken') });
      return;
    }

    if (!result.ok || !result.data) {
      setFormError(result.ok ? null : sayProblem(result));
      return;
    }

    const organizationId = result.data.id;

    // The dashboard falls back to the first organization, so a failure here can't strand anyone.
    await runAuthCall(() => authClient.organization.setActive({ organizationId }));

    router.replace('/');
    router.refresh();
  }

  return (
    <Form
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(event) => void handleSubmit(create)(event)}
    >
      {formError && <Problem message={formError} />}

      <OffersField control={control} label={offers('question')} name="offers" />
      <FormTextField
        control={control}
        name="name"
        label={t('name')}
        autoComplete="organization"
        onValueChange={(name) => {
          // Follows the name until the organiser edits the address themselves.
          if (!formState.dirtyFields.slug) {
            setValue('slug', toSlug(name, ORGANIZATION_SLUG_MAX_LENGTH), {
              shouldValidate: formState.isSubmitted,
            });
          }
        }}
      />
      <FormTextField
        control={control}
        name="slug"
        label={t('webAddress')}
        autoComplete="off"
        description={t('webAddressHint', { address: slug || t('webAddressPlaceholder') })}
      />
      <FormSelectField
        control={control}
        name="currency"
        label={t('currency')}
        description={currency === 'NPR' ? t('currencyNepal') : t('currencyHint')}
        options={currencyOptions}
      />

      <PendingButton icon={Plus} fullWidth type="submit" isPending={formState.isSubmitting}>
        {t('submit')}
      </PendingButton>
    </Form>
  );
}
