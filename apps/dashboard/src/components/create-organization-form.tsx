'use client';

import { Button, Form, Spinner } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { organizationsControllerCreate } from '@ticketpulse/api-client';
import {
  createOrganizationSchema,
  ORGANIZATION_SLUG_MAX_LENGTH,
  type CreateOrganizationInput,
} from '@ticketpulse/contracts';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { authClient, runAuthCall } from '../lib/auth-client';
import { browserApi } from '../lib/browser-api';
import { FormError } from './form-error';
import { FormTextField } from './form-text-field';

const UNREACHABLE = "We couldn't reach the server. Check your connection and try again.";

function toSlug(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, ORGANIZATION_SLUG_MAX_LENGTH)
    .replace(/^-+|-+$/g, '');
}

export function CreateOrganizationForm() {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState, setError, setValue } = useForm<CreateOrganizationInput>(
    {
      resolver: zodResolver(createOrganizationSchema),
      defaultValues: { name: '', slug: '' },
      mode: 'onTouched',
    },
  );
  const slug = useWatch({ control, name: 'slug' });

  async function create(values: CreateOrganizationInput) {
    setFormError(null);

    try {
      const { data, response } = await organizationsControllerCreate({
        client: browserApi,
        body: values,
      });

      if (response?.status === 409) {
        setError('slug', { message: 'That web address is taken. Try another.' });
        return;
      }

      if (!data) {
        setFormError(UNREACHABLE);
        return;
      }

      // The dashboard falls back to the first organization, so a failure here can't strand anyone.
      await runAuthCall(() => authClient.organization.setActive({ organizationId: data.id }));
    } catch {
      setFormError(UNREACHABLE);
      return;
    }

    router.replace('/');
    router.refresh();
  }

  return (
    <Form
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(event) => void handleSubmit(create)(event)}
    >
      {formError && <FormError message={formError} />}

      <FormTextField
        control={control}
        name="name"
        label="Organisation name"
        autoComplete="organization"
        onValueChange={(name) => {
          // Follows the name until the organiser edits the address themselves.
          if (!formState.dirtyFields.slug) {
            setValue('slug', toSlug(name), { shouldValidate: formState.isSubmitted });
          }
        }}
      />
      <FormTextField
        control={control}
        name="slug"
        label="Web address"
        autoComplete="off"
        description={`Your public page: ticketpulse.co.uk/o/${slug || 'your-name'}`}
      />

      <Button fullWidth type="submit" isPending={formState.isSubmitting}>
        {({ isPending }) => (
          <>
            {isPending && <Spinner color="current" size="sm" />}
            Create organisation
          </>
        )}
      </Button>
    </Form>
  );
}
