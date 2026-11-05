'use client';

import { FloppyDisk, Plus } from '@gravity-ui/icons';
import { Button, Form, Spinner, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, poolsControllerCreate, poolsControllerUpdate } from '@ticketpulse/api-client';
import { MAX_POOL_CAPACITY, type PoolView } from '@ticketpulse/contracts';
import { FormTextField } from '@ticketpulse/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { FormDialog } from '../../shared/forms/form-dialog';
import { FormError } from '../../shared/forms/form-error';

const CONFLICT = 'Someone else changed this pool. Close this and open it again.';

const poolFormSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name'),
  capacity: z
    .string()
    .trim()
    .regex(/^\d+$/, 'Enter a whole number')
    .refine(
      (value) => Number(value) <= MAX_POOL_CAPACITY,
      `Use ${MAX_POOL_CAPACITY.toLocaleString('en-GB')} or fewer`,
    ),
});

type PoolFormValues = z.infer<typeof poolFormSchema>;

export type PoolDialogProps = {
  organizationId: string;
  eventId: string;
  pool?: PoolView;
  onClose: () => void;
};

export function PoolDialog({ organizationId, eventId, pool, onClose }: PoolDialogProps) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState, setError } = useForm<PoolFormValues>({
    resolver: zodResolver(poolFormSchema),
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
      toast.success(pool ? 'Pool saved' : 'Pool added');
      onClose();
      router.refresh();
    } else if (result.code === 'POOL_CAPACITY_TOO_LOW') {
      setError('capacity', {
        message: `Can't go below the ${String((pool?.sold ?? 0) + (pool?.held ?? 0))} already sold or held`,
      });
    } else {
      setFormError(result.status === 409 ? CONFLICT : result.message);
    }
  }

  return (
    <FormDialog title={pool ? 'Edit capacity pool' : 'Add capacity pool'} onClose={onClose}>
      <Form
        className="flex flex-col gap-4 p-1"
        validationBehavior="aria"
        onSubmit={(event) => void handleSubmit(save)(event)}
      >
        {formError && <FormError message={formError} />}
        <FormTextField
          control={control}
          name="name"
          label="Name"
          description="For example, General admission or Camping."
        />
        <FormTextField
          control={control}
          name="capacity"
          label="Capacity"
          description="The most tickets that can be sold from this pool."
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
              {pool ? 'Save changes' : 'Add pool'}
            </>
          )}
        </Button>
      </Form>
    </FormDialog>
  );
}
