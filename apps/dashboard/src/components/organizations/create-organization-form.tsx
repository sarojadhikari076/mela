'use client';

import { Plus } from '@gravity-ui/icons';
import { Form } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, organizationsControllerCreate } from '@mela/api-client';
import {
  createOrganizationSchema,
  CURRENCY_NAMES,
  ORGANIZATION_SLUG_MAX_LENGTH,
  SUPPORTED_CURRENCIES,
  toCurrencyCode,
  toSlug,
} from '@mela/contracts';
import { FormTextField, Problem, PendingButton } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';

import { authClient, runAuthCall } from '../../lib/browser/auth-client';
import { browserApi } from '../../lib/browser/browser-api';
import { FormSelectField, NO_SELECTION } from '../../shared/forms/form-select-field';

const CURRENCY_OPTIONS = [
  { value: NO_SELECTION, label: 'Choose a currency' },
  ...SUPPORTED_CURRENCIES.map((value) => ({ value, label: CURRENCY_NAMES[value] })),
];

/**
 * The currency starts unchosen and has to be picked, rather than starting at pounds: it is where
 * the Stripe account opens, and an account can't move country once it's open (decision 433).
 */
const createFormSchema = createOrganizationSchema.extend({
  currency: z
    .string()
    .refine((value) => SUPPORTED_CURRENCIES.some((code) => code === value), 'Choose a currency'),
});

type CreateFormValues = z.infer<typeof createFormSchema>;

function currencyHint(currency: string): string {
  return currency === 'NPR'
    ? "Rupee tickets can be set up now. They go on sale when Nepal's wallets arrive, because Stripe doesn't pay out in Nepal."
    : 'Your events sell in this, and Stripe pays you out in it, so choose the one your bank account is in. You can change it later for new events.';
}

export function CreateOrganizationForm() {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState, setError, setValue } = useForm<CreateFormValues>({
    resolver: zodResolver(createFormSchema),
    defaultValues: { name: '', slug: '', currency: NO_SELECTION },
    mode: 'onTouched',
  });
  const slug = useWatch({ control, name: 'slug' });
  const currency = useWatch({ control, name: 'currency' });

  async function create(values: CreateFormValues) {
    setFormError(null);

    const body = { ...values, currency: toCurrencyCode(values.currency) };
    const result = await attempt(() => organizationsControllerCreate({ client: browserApi, body }));

    if (!result.ok && result.status === 409) {
      setError('slug', { message: 'That web address is taken. Try another.' });
      return;
    }

    if (!result.ok || !result.data) {
      setFormError(result.ok ? null : result.message);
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

      <FormTextField
        control={control}
        name="name"
        label="Organisation name"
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
        label="Web address"
        autoComplete="off"
        description={`How you're identified on Mela: ${slug || 'your-name'}`}
      />
      <FormSelectField
        control={control}
        name="currency"
        label="Currency"
        description={currencyHint(currency)}
        options={CURRENCY_OPTIONS}
      />

      <PendingButton icon={Plus} fullWidth type="submit" isPending={formState.isSubmitting}>
        Create organisation
      </PendingButton>
    </Form>
  );
}
