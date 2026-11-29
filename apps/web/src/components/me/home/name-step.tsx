'use client';

import { Check } from '@gravity-ui/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { NAME_MAX_LENGTH } from '@mela/contracts';
import { Form, FormTextField, PendingButton, Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { saveBuyerName } from '../../../lib/buyer-auth';
import { useMe } from '../shell/me-session';
import { Panel } from '../ui/panel';

type NameValues = { name: string };

/**
 * An account made by a code has no name yet (decision 1034). Home asks for it first, as the
 * functions it plans and the answers it sends carry it (decision 1123).
 */
export function NameStep() {
  const t = useTranslations('me.home');
  const { reloadSession } = useMe();
  const [problem, setProblem] = useState<string | null>(null);
  const resolver = zodResolver(
    z.object({
      name: z
        .string()
        .trim()
        .min(1, { error: t('nameError') })
        .max(NAME_MAX_LENGTH),
    }),
  );
  const { control, handleSubmit, formState } = useForm<NameValues>({
    resolver,
    defaultValues: { name: '' },
  });

  async function save({ name }: NameValues) {
    setProblem(null);

    if (await saveBuyerName(name.trim())) {
      reloadSession();
    } else {
      setProblem(t('nameFailed'));
    }
  }

  return (
    <Panel description={t('nameLead')} title={t('nameTitle')}>
      <Form
        className="flex flex-wrap items-end gap-3"
        validationBehavior="aria"
        onSubmit={(event) => void handleSubmit(save)(event)}
      >
        <div className="min-w-0 grow basis-48">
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
