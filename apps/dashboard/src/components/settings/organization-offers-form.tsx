'use client';

import { FloppyDisk } from '@gravity-ui/icons';
import { Form, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, organizationsControllerUpdate } from '@mela/api-client';
import { organizationOffersSchema, type OrganizationOffers } from '@mela/contracts';
import { Problem, PendingButton } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { OffersField } from '../../shared/forms/offers-field';

const offersFormSchema = z.object({ offers: organizationOffersSchema });

type OffersFormValues = z.infer<typeof offersFormSchema>;

export type OrganizationOffersFormProps = {
  organizationId: string;
  offers: OrganizationOffers;
};

/**
 * What the organisation offers (decision 670), which decides its menus. Saved with a button, and
 * the page refreshes after, so the sidebar changes in front of the person who changed it. The API
 * keeps tickets on while an event is still to come, and the form says why.
 */
export function OrganizationOffersForm({ organizationId, offers }: OrganizationOffersFormProps) {
  const t = useTranslations('offers');
  const sayProblem = useProblem();
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState, reset } = useForm<OffersFormValues>({
    resolver: zodResolver(offersFormSchema),
    defaultValues: { offers },
  });

  async function save(values: OffersFormValues) {
    setFormError(null);

    const result = await attempt(() =>
      organizationsControllerUpdate({
        client: browserApi,
        path: { orgId: organizationId },
        body: values,
      }),
    );

    if (!result.ok) {
      setFormError(
        result.code === 'TICKETS_STILL_SELLING' ? t('stillSelling') : sayProblem(result),
      );
      return;
    }

    const saved = result.data?.offers ?? values.offers;

    reset({ offers: saved });
    toast.success(t('saved', { offers: saved }));
    router.refresh();
  }

  return (
    <Form
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(submitEvent) => void handleSubmit(save)(submitEvent)}
    >
      {formError && <Problem message={formError} />}
      <OffersField
        control={control}
        description={t('description')}
        label={t('label')}
        name="offers"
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
