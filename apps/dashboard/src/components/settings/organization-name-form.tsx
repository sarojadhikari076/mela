'use client';

import { FloppyDisk } from '@gravity-ui/icons';
import { Button, Form, Spinner, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, organizationsControllerRename } from '@ticketpulse/api-client';
import { renameOrganizationSchema, type RenameOrganizationInput } from '@ticketpulse/contracts';
import { FormTextField, Problem } from '@ticketpulse/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';

export type OrganizationNameFormProps = {
  organizationId: string;
  name: string;
};

/**
 * The name is on every email, every PDF ticket and every event page, so a change here shows up
 * everywhere at once. The web address is deliberately not editable: links to it would break.
 */
export function OrganizationNameForm({ organizationId, name }: OrganizationNameFormProps) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState, reset } = useForm<RenameOrganizationInput>({
    resolver: zodResolver(renameOrganizationSchema),
    defaultValues: { name },
    mode: 'onTouched',
  });

  async function save(values: RenameOrganizationInput) {
    setFormError(null);

    const result = await attempt(() =>
      organizationsControllerRename({
        client: browserApi,
        path: { orgId: organizationId },
        body: values,
      }),
    );

    if (!result.ok) {
      setFormError(result.message);
      return;
    }

    reset({ name: result.data?.name ?? values.name });
    toast.success('Organisation renamed');
    router.refresh();
  }

  return (
    <Form
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(submitEvent) => void handleSubmit(save)(submitEvent)}
    >
      {formError && <Problem message={formError} />}
      <FormTextField
        control={control}
        description="Buyers see this on the event page, in their ticket email and on the PDF. Changing it changes all of them."
        label="Organisation name"
        name="name"
      />
      <Button className="self-start" isPending={formState.isSubmitting} type="submit">
        {({ isPending }) => (
          <>
            {isPending ? <Spinner color="current" size="sm" /> : <FloppyDisk aria-hidden />}
            Save name
          </>
        )}
      </Button>
    </Form>
  );
}
