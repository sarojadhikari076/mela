'use client';

import { FloppyDisk } from '@gravity-ui/icons';
import { Form, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, organizationsControllerUpdate } from '@mela/api-client';
import {
  CURRENCY_NAMES,
  SUPPORTED_CURRENCIES,
  toCurrencyCode,
  type CurrencyCode,
} from '@mela/contracts';
import { Problem, PendingButton } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { FormSelectField } from '../../shared/forms/form-select-field';

const OPTIONS = SUPPORTED_CURRENCIES.map((value) => ({ value, label: CURRENCY_NAMES[value] }));

const currencyFormSchema = z.object({ currency: z.enum(SUPPORTED_CURRENCIES) });

type CurrencyFormValues = z.infer<typeof currencyFormSchema>;

export type OrganizationCurrencyFormProps = {
  organizationId: string;
  currency: CurrencyCode;
};

/**
 * What new events sell in (decision 433). Saved with a button, unlike the brand colour, because
 * nothing on the page shows the change: it reaches the next event made, never one that exists,
 * since each event keeps its own currency (decision 430).
 */
export function OrganizationCurrencyForm({
  organizationId,
  currency,
}: OrganizationCurrencyFormProps) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState, reset } = useForm<CurrencyFormValues>({
    resolver: zodResolver(currencyFormSchema),
    defaultValues: { currency },
  });

  async function save(values: CurrencyFormValues) {
    setFormError(null);

    const result = await attempt(() =>
      organizationsControllerUpdate({
        client: browserApi,
        path: { orgId: organizationId },
        body: values,
      }),
    );

    if (!result.ok) {
      setFormError(result.message);
      return;
    }

    const saved = toCurrencyCode(result.data?.currency ?? values.currency);

    reset({ currency: saved });
    toast.success(`New events will sell in ${CURRENCY_NAMES[saved]}`);
    router.refresh();
  }

  return (
    <Form
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(submitEvent) => void handleSubmit(save)(submitEvent)}
    >
      {formError && <Problem message={formError} />}
      <FormSelectField
        control={control}
        name="currency"
        label="Currency"
        description="New events sell in this, and a new Stripe account opens to pay out in it. Events you've already made keep their own."
        options={OPTIONS}
      />
      <PendingButton
        icon={FloppyDisk}
        className="self-start"
        isPending={formState.isSubmitting}
        type="submit"
      >
        Save currency
      </PendingButton>
    </Form>
  );
}
