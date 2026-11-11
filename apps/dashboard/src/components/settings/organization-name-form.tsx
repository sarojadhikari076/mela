'use client';

import { FloppyDisk } from '@gravity-ui/icons';
import { Form, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, organizationsControllerUpdate } from '@mela/api-client';
import { organizationNameSchema, type OrganizationNameInput } from '@mela/contracts';
import { FormTextField, Problem, PendingButton } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { useResolver } from '../../lib/browser/use-resolver';

const RESOLVER = zodResolver(organizationNameSchema);

export type OrganizationNameFormProps = {
  organizationId: string;
  name: string;
};

/**
 * The name is on every email, every PDF ticket and every event page, so a change here shows up
 * everywhere at once. The web address is deliberately not editable: links to it would break.
 */
export function OrganizationNameForm({ organizationId, name }: OrganizationNameFormProps) {
  const t = useTranslations('settings.name');
  const sayProblem = useProblem();
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState, reset } = useForm<OrganizationNameInput>({
    resolver: useResolver(RESOLVER),
    defaultValues: { name },
    mode: 'onTouched',
  });

  async function save(values: OrganizationNameInput) {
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

    reset({ name: result.data?.name ?? values.name });
    toast.success(t('saved'));
    router.refresh();
  }

  return (
    <Form
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(submitEvent) => void handleSubmit(save)(submitEvent)}
    >
      {formError && <Problem message={formError} />}
      <FormTextField
        control={control}
        description={t('description')}
        label={t('label')}
        name="name"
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
