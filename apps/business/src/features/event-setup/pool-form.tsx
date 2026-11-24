import { MAX_POOL_CAPACITY, type PoolView } from '@mela/contracts';
import { FormGroup } from '@mela/native/ui/form-group';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { countOf } from '../../shared/amount-text';
import { useDiscardGuard } from '../../shared/discard-guard';
import { FormField, Notice } from '../../shared/form-parts';

type PoolValues = { name: string; capacity: string };

export type PoolInput = { name: string; capacity: number };

export type PoolFormProps = {
  /** The pool to change, or undefined for a new one. */
  pool: PoolView | undefined;
  /** Null once saved. */
  onSave: (input: PoolInput) => Promise<string | null>;
};

/**
 * A capacity pool (decision 1023): its name and the most tickets it lets sell, which can't go below
 * what's sold or held already. Its two fields are one group of rows (decision 1080).
 */
export function PoolForm({ pool, onSave }: PoolFormProps) {
  const t = useTranslations('capacity.dialog');
  const [problem, setProblem] = useState<string | null>(null);
  const taken = pool ? pool.sold + pool.held + pool.allocated : 0;
  const { control, handleSubmit, formState, setError } = useForm<PoolValues>({
    defaultValues: { name: pool?.name ?? '', capacity: pool ? String(pool.capacity) : '' },
  });
  useDiscardGuard(formState);
  const submit = handleSubmit(async ({ name, capacity }) => {
    setProblem(null);

    const count = countOf(capacity);

    if (name.trim() === '') {
      setError('name', { message: t('nameRequired') });
    } else if (count === null) {
      setError('capacity', { message: t('wholeNumber') });
    } else if (count > MAX_POOL_CAPACITY) {
      setError('capacity', { message: t('maxCapacity', { max: MAX_POOL_CAPACITY }) });
    } else if (count < taken) {
      setError('capacity', { message: t('tooLow', { count: taken }) });
    } else {
      setProblem(await onSave({ name: name.trim(), capacity: count }));
    }
  });

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormGroup>
        <FormField
          autoFocus
          control={control}
          description={t('nameHint')}
          kind="itemName"
          label={t('name')}
          name="name"
        />
        <FormField
          control={control}
          description={t('capacityHint')}
          kind="count"
          label={t('capacity')}
          name="capacity"
        />
      </FormGroup>
      <Button
        isDisabled={formState.isSubmitting || (pool !== undefined && !formState.isDirty)}
        onPress={() => {
          void submit();
        }}
      >
        {pool ? t('saveChanges') : t('addPool')}
      </Button>
    </View>
  );
}
