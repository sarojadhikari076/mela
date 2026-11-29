'use client';

import { ArrowRight } from '@gravity-ui/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, meControllerUpdate } from '@mela/api-client';
import { Form, FormTextField, PendingButton, Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { useResolver } from '../../lib/browser/use-resolver';
import { nameSchema, type NameValues } from '../../lib/name-schema';

const RESOLVER = zodResolver(nameSchema);

export type NameStepProps = { onSaved: () => void };

/**
 * An account a code has just made has no name (ADR 0015). It is asked once, before anything else,
 * because a team sees it beside everything its owner does and emails open with it.
 */
export function NameStep({ onSaved }: NameStepProps) {
  const t = useTranslations('auth.name');
  const sayProblem = useProblem();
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

    onSaved();
  }

  return (
    <Form
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(event) => void handleSubmit(save)(event)}
    >
      {problem && <Problem message={problem} />}
      <FormTextField autoComplete="name" control={control} label={t('label')} name="name" />
      <PendingButton fullWidth icon={ArrowRight} isPending={formState.isSubmitting} type="submit">
        {t('submit')}
      </PendingButton>
    </Form>
  );
}
