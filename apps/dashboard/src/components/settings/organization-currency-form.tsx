'use client';

import { FloppyDisk } from '@gravity-ui/icons';
import { Form, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, organizationsControllerUpdate } from '@mela/api-client';
import { SUPPORTED_CURRENCIES, toCurrencyCode, type CurrencyCode } from '@mela/contracts';
import { Problem, PendingButton } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { FormSelectField } from '../../shared/forms/form-select-field';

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
  const t = useTranslations('settings.currency');
  const sayProblem = useProblem();
  const names = useTranslations('currencies');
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
      setFormError(sayProblem(result));
      return;
    }

    const saved = toCurrencyCode(result.data?.currency ?? values.currency);

    reset({ currency: saved });
    toast.success(t('saved', { currency: names(saved) }));
    router.refresh();
  }

  const options = SUPPORTED_CURRENCIES.map((value) => ({ value, label: names(value) }));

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
        label={t('label')}
        description={t('description')}
        options={options}
      />
      <PendingButton
        icon={FloppyDisk}
        className="self-start"
        isPending={formState.isSubmitting}
        type="submit"
      >
        {t('submit')}
      </PendingButton>
    </Form>
  );
}
