'use client';

import { Plus } from '@gravity-ui/icons';
import { Button, Form, Spinner } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, organizationsControllerCreate } from '@ticketpulse/api-client';
import {
  createOrganizationSchema,
  ORGANIZATION_SLUG_MAX_LENGTH,
  toSlug,
  type CreateOrganizationInput,
} from '@ticketpulse/contracts';
import { FormTextField } from '@ticketpulse/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { authClient, runAuthCall } from '../../lib/browser/auth-client';
import { browserApi } from '../../lib/browser/browser-api';
import { FormError } from '../../shared/forms/form-error';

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

    const result = await attempt(() =>
      organizationsControllerCreate({ client: browserApi, body: values }),
    );

    if (!result.ok && result.status === 409) {
      setError('slug', { message: 'That web address is taken. Try another.' });
      return;
    }

    if (!result.ok || !result.data) {
      setFormError(result.ok ? null : result.message);
      return;
    }

    const organizationId = result.data.id;

    // The dashboard falls back to the first organization, so a failure here can't strand anyone.
    await runAuthCall(() => authClient.organization.setActive({ organizationId }));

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
            setValue('slug', toSlug(name, ORGANIZATION_SLUG_MAX_LENGTH), {
              shouldValidate: formState.isSubmitted,
            });
          }
        }}
      />
      <FormTextField
        control={control}
        name="slug"
        label="Web address"
        autoComplete="off"
        description={`How you're identified on TicketPulse: ${slug || 'your-name'}`}
      />

      <Button fullWidth type="submit" isPending={formState.isSubmitting}>
        {({ isPending }) => (
          <>
            {isPending ? <Spinner color="current" size="sm" /> : <Plus aria-hidden />}
            Create organisation
          </>
        )}
      </Button>
    </Form>
  );
}
