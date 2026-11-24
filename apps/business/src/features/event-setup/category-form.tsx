import { zodResolver } from '@hookform/resolvers/zod';
import { categoryInputSchema, type CategoryView } from '@mela/contracts';
import { FormGroup } from '@mela/native/ui/form-group';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';
import type { z } from 'zod';

import { useDiscardGuard } from '../../shared/discard-guard';
import { FormField, Notice } from '../../shared/form-parts';

const RESOLVER = zodResolver(categoryInputSchema);

export type CategoryInput = z.output<typeof categoryInputSchema>;

export type CategoryFormProps = {
  /** The category to change, or undefined for a new one. */
  category: CategoryView | undefined;
  /** Null once saved. */
  onSave: (input: CategoryInput) => Promise<string | null>;
};

/**
 * A ticket category (decision 1023): its name, the heading buyers see, and a line about it, as
 * one group of rows (decision 1080).
 */
export function CategoryForm({ category, onSave }: CategoryFormProps) {
  const t = useTranslations('tickets.category');
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<
    z.input<typeof categoryInputSchema>,
    unknown,
    CategoryInput
  >({
    resolver: RESOLVER,
    defaultValues: { name: category?.name ?? '', description: category?.description ?? '' },
  });
  useDiscardGuard(formState);
  const submit = handleSubmit(async (values) => {
    setProblem(null);
    setProblem(await onSave(values));
  });

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormGroup footer={t('nameHint')}>
        <FormField autoFocus control={control} kind="itemName" label={t('name')} name="name" />
        <FormField control={control} kind="note" label={t('description')} name="description" />
      </FormGroup>
      <Button
        isDisabled={formState.isSubmitting || (category !== undefined && !formState.isDirty)}
        onPress={() => {
          void submit();
        }}
      >
        {category ? t('saveChanges') : t('add')}
      </Button>
    </View>
  );
}
