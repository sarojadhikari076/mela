'use client';

import { FloppyDisk, Plus } from '@gravity-ui/icons';
import { Button, Form, Spinner, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  attempt,
  ticketCategoriesControllerCreate,
  ticketCategoriesControllerUpdate,
} from '@mela/api-client';
import { categoryInputSchema, type CategoryInput, type CategoryView } from '@mela/contracts';
import { FormSheet, FormTextField, Problem } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';
import { useResolver } from '../../lib/browser/use-resolver';
import { useStaleProblem } from '../../lib/browser/use-stale-problem';

const CATEGORY_RESOLVER = zodResolver(categoryInputSchema);

export type CategoryDialogProps = {
  organizationId: string;
  eventId: string;
  category?: CategoryView;
  onClose: () => void;
};

export function CategoryDialog({
  organizationId,
  eventId,
  category,
  onClose,
}: CategoryDialogProps) {
  const router = useRouter();
  const t = useTranslations('tickets.category');
  const sayFailure = useStaleProblem(t('conflict'));
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<CategoryInput>({
    resolver: useResolver(CATEGORY_RESOLVER),
    defaultValues: { name: category?.name ?? '', description: category?.description ?? '' },
    mode: 'onTouched',
  });

  async function save(body: CategoryInput) {
    setFormError(null);

    const path = { orgId: organizationId, eventId };

    const result = await attempt(() =>
      category
        ? ticketCategoriesControllerUpdate({
            client: browserApi,
            path: { ...path, categoryId: category.id },
            headers: { 'If-Match': String(category.version) },
            body,
          })
        : ticketCategoriesControllerCreate({ client: browserApi, path, body }),
    );

    if (result.ok) {
      toast.success(category ? t('saved') : t('added'));
      onClose();
      router.refresh();
    } else {
      setFormError(sayFailure(result));
    }
  }

  return (
    <FormSheet title={category ? t('editTitle') : t('addTitle')} onClose={onClose}>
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
          multiline
          name="description"
          label={t('description')}
          isRequired={false}
        />
        <Button fullWidth type="submit" isPending={formState.isSubmitting}>
          {({ isPending }) => (
            <>
              {isPending ? (
                <Spinner color="current" size="sm" />
              ) : category ? (
                <FloppyDisk aria-hidden />
              ) : (
                <Plus aria-hidden />
              )}
              {category ? t('saveChanges') : t('add')}
            </>
          )}
        </Button>
      </Form>
    </FormSheet>
  );
}
