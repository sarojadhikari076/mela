'use client';

import { FloppyDisk, Plus } from '@gravity-ui/icons';
import { Button, Spinner, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, poolsControllerCreate, poolsControllerUpdate } from '@mela/api-client';
import { MAX_POOL_CAPACITY, type PoolView } from '@mela/contracts';
import { Form, FormSheet, FormTextField, Problem } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { useStaleProblem } from '../../lib/browser/use-stale-problem';

type DialogWords = ReturnType<typeof useTranslations<'capacity.dialog'>>;

const poolFormSchema = (t: DialogWords) =>
  z.object({
    name: z.string().trim().min(1, t('nameRequired')),
    capacity: z
      .string()
      .trim()
      .regex(/^\d+$/, t('wholeNumber'))
      .refine(
        (value) => Number(value) <= MAX_POOL_CAPACITY,
        t('maxCapacity', { max: MAX_POOL_CAPACITY }),
      ),
  });

type PoolFormValues = z.infer<ReturnType<typeof poolFormSchema>>;

export type PoolDialogProps = {
  organizationId: string;
  eventId: string;
  pool?: PoolView;
  onClose: () => void;
};

export function PoolDialog({ organizationId, eventId, pool, onClose }: PoolDialogProps) {
  const router = useRouter();
  const t = useTranslations('capacity.dialog');
  const sayFailure = useStaleProblem(t('conflict'));
  const [formError, setFormError] = useState<string | null>(null);
  const resolver = useMemo(() => zodResolver(poolFormSchema(t)), [t]);
  const { control, handleSubmit, formState, setError } = useForm<PoolFormValues>({
    resolver,
    defaultValues: { name: pool?.name ?? '', capacity: pool ? String(pool.capacity) : '' },
    mode: 'onTouched',
  });

  async function save({ name, capacity }: PoolFormValues) {
    setFormError(null);

    const body = { name, capacity: Number(capacity) };
    const path = { orgId: organizationId, eventId };

    const result = await attempt(() =>
      pool
        ? poolsControllerUpdate({
            client: browserApi,
            path: { ...path, poolId: pool.id },
            headers: { 'If-Match': String(pool.version) },
            body,
          })
        : poolsControllerCreate({ client: browserApi, path, body }),
    );

    if (result.ok) {
      toast.success(pool ? t('saved') : t('added'));
      onClose();
      router.refresh();
    } else if (result.code === 'POOL_CAPACITY_TOO_LOW') {
      setError('capacity', {
        message: t('tooLow', { count: (pool?.sold ?? 0) + (pool?.held ?? 0) }),
      });
    } else {
      setFormError(sayFailure(result));
    }
  }

  return (
    <FormSheet title={pool ? t('editTitle') : t('addTitle')} onClose={onClose}>
      <Form
        className="flex flex-col gap-4"
        validationBehavior="aria"
        onSubmit={(event) => void handleSubmit(save)(event)}
      >
        {formError && <Problem message={formError} />}
        <FormTextField
          control={control}
          name="name"
          label={t('name')}
          description={t('nameHint')}
        />
        <FormTextField
          control={control}
          name="capacity"
          label={t('capacity')}
          description={t('capacityHint')}
        />
        <Button fullWidth type="submit" isPending={formState.isSubmitting}>
          {({ isPending }) => (
            <>
              {isPending ? (
                <Spinner color="current" size="sm" />
              ) : pool ? (
                <FloppyDisk aria-hidden />
              ) : (
                <Plus aria-hidden />
              )}
              {pool ? t('saveChanges') : t('addPool')}
            </>
          )}
        </Button>
      </Form>
    </FormSheet>
  );
}
