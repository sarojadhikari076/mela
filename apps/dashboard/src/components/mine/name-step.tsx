'use client';

import { Check } from '@gravity-ui/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, meControllerUpdate } from '@mela/api-client';
import { signUpSchema } from '@mela/contracts';
import { Form, FormTextField, PendingButton, Problem } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { useResolver } from '../../lib/browser/use-resolver';
import { Panel } from '../../shared/panel';

/** The rule sign-up holds a name to. */
const nameSchema = signUpSchema.pick({ name: true });
const RESOLVER = zodResolver(nameSchema);

type NameValues = z.infer<typeof nameSchema>;

/**
 * An account made by a code has no name yet (decision 1034). Mine asks for it first, as the
 * invitations and functions it will make carry it (decision 1123).
 */
export function NameStep() {
  const t = useTranslations('mine');
  const sayProblem = useProblem();
  const router = useRouter();
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<NameValues>({
    resolver: useResolver(RESOLVER),
    defaultValues: { name: '' },
    mode: 'onTouched',
  });

  async function save(values: NameValues) {
    setProblem(null);

    const result = await attempt(() => meControllerUpdate({ client: browserApi, body: values }));

    if (!result.ok) {
      setProblem(sayProblem(result));
      return;
    }

    router.refresh();
  }

  return (
    <Panel description={t('nameLead')} title={t('nameTitle')}>
      <Form
        className="flex flex-col gap-4 sm:flex-row sm:items-end"
        validationBehavior="aria"
        onSubmit={(event) => void handleSubmit(save)(event)}
      >
        <div className="grow">
          <FormTextField autoComplete="name" control={control} label={t('name')} name="name" />
        </div>
        <PendingButton icon={Check} isPending={formState.isSubmitting} type="submit">
          {t('nameSave')}
        </PendingButton>
      </Form>
      {problem && <Problem message={problem} />}
    </Panel>
  );
}
