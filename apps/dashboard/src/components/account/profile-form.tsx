'use client';

import { FloppyDisk } from '@gravity-ui/icons';
import { Form, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, meControllerUpdate } from '@mela/api-client';
import { signUpSchema } from '@mela/contracts';
import { FormTextField, PendingButton, Problem } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { useResolver } from '../../lib/browser/use-resolver';

/** The rule sign-up holds a name to, so the two can't drift. */
const profileSchema = signUpSchema.pick({ name: true });
const RESOLVER = zodResolver(profileSchema);

type ProfileValues = z.infer<typeof profileSchema>;

export type ProfileFormProps = { name: string };

/** The name teammates see beside what this person did, and that emails to them open with. */
export function ProfileForm({ name }: ProfileFormProps) {
  const t = useTranslations('accountPage.profile');
  const sayProblem = useProblem();
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState, reset } = useForm<ProfileValues>({
    resolver: useResolver(RESOLVER),
    defaultValues: { name },
    mode: 'onTouched',
  });

  async function save(values: ProfileValues) {
    setFormError(null);

    const result = await attempt(() => meControllerUpdate({ client: browserApi, body: values }));

    if (!result.ok) {
      setFormError(sayProblem(result));
      return;
    }

    reset(values);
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
      <FormTextField autoComplete="name" control={control} label={t('name')} name="name" />
      <PendingButton
        className="self-start"
        icon={FloppyDisk}
        isDisabled={!formState.isDirty}
        isPending={formState.isSubmitting}
        type="submit"
      >
        {t('save')}
      </PendingButton>
    </Form>
  );
}
