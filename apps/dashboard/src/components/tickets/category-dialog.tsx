'use client';

import { FloppyDisk, Plus } from '@gravity-ui/icons';
import { Button, Form, Spinner, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ticketCategoriesControllerCreate,
  ticketCategoriesControllerUpdate,
} from '@ticketpulse/api-client';
import { categoryInputSchema, type CategoryInput, type CategoryView } from '@ticketpulse/contracts';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { browserApi } from '../../lib/browser-api';
import { FormError } from '../form-error';
import { FormTextField } from '../form-text-field';
import { FormDialog } from './form-dialog';

const UNREACHABLE = "We couldn't reach the server. Your changes haven't been saved.";
const CONFLICT = 'Someone else changed this category. Close this and open it again.';

export function CategoryDialog({
  organizationId,
  eventId,
  category,
  onClose,
}: {
  organizationId: string;
  eventId: string;
  category?: CategoryView;
  onClose: () => void;
}) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<CategoryInput>({
    resolver: zodResolver(categoryInputSchema),
    defaultValues: { name: category?.name ?? '', description: category?.description ?? '' },
    mode: 'onTouched',
  });

  async function save(body: CategoryInput) {
    setFormError(null);

    const path = { orgId: organizationId, eventId };

    try {
      const { data, response } = category
        ? await ticketCategoriesControllerUpdate({
            client: browserApi,
            path: { ...path, categoryId: category.id },
            headers: { 'If-Match': String(category.version) },
            body,
          })
        : await ticketCategoriesControllerCreate({ client: browserApi, path, body });

      if (response?.status === 409) {
        setFormError(CONFLICT);
        return;
      }

      if (!data) {
        setFormError(UNREACHABLE);
        return;
      }

      toast.success(category ? 'Category saved' : 'Category added');
      onClose();
      router.refresh();
    } catch {
      setFormError(UNREACHABLE);
    }
  }

  return (
    <FormDialog title={category ? 'Edit category' : 'Add category'} onClose={onClose}>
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
          description="Buyers see this as a heading, such as VIP, Camping or Merchandise."
        />
        <FormTextField
          control={control}
          multiline
          name="description"
          label="Description"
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
              {category ? 'Save changes' : 'Add category'}
            </>
          )}
        </Button>
      </Form>
    </FormDialog>
  );
}
