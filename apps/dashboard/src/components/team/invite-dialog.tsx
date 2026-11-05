'use client';

import { PaperPlane } from '@gravity-ui/icons';
import { Button, Form, Spinner, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, invitationsControllerInvite } from '@ticketpulse/api-client';
import {
  inviteMemberSchema,
  type InviteMemberInput,
  type OrganizationRole,
} from '@ticketpulse/contracts';
import { FormTextField } from '@ticketpulse/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';
import { FormDialog } from '../../shared/forms/form-dialog';
import { FormError } from '../../shared/forms/form-error';
import { FormSelectField } from '../../shared/forms/form-select-field';

import { roleOptions } from './role-field';

export type InviteDialogProps = {
  organizationId: string;
  actorRole: OrganizationRole;
  onClose: () => void;
};

export function InviteDialog({ organizationId, actorRole, onClose }: InviteDialogProps) {
  const router = useRouter();
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<InviteMemberInput>({
    resolver: zodResolver(inviteMemberSchema),
    defaultValues: { email: '', role: 'event_manager' },
    mode: 'onTouched',
  });

  async function invite(values: InviteMemberInput) {
    setProblem(null);

    const result = await attempt(() =>
      invitationsControllerInvite({
        client: browserApi,
        path: { orgId: organizationId },
        body: values,
      }),
    );

    if (!result.ok || !result.data) {
      setProblem(result.ok ? null : result.message);
      return;
    }

    toast.success(`Invitation sent to ${result.data.email}`);
    onClose();
    router.refresh();
  }

  return (
    <FormDialog title="Invite someone" onClose={onClose}>
      <Form
        className="flex flex-col gap-4 p-1"
        validationBehavior="aria"
        onSubmit={(event) => void handleSubmit(invite)(event)}
      >
        <FormTextField
          control={control}
          name="email"
          label="Email"
          type="email"
          autoComplete="off"
        />
        <FormSelectField
          control={control}
          name="role"
          label="Role"
          options={roleOptions(actorRole)}
        />
        {problem && <FormError message={problem} />}
        <Button fullWidth type="submit" isPending={formState.isSubmitting}>
          {({ isPending }) => (
            <>
              {isPending ? <Spinner color="current" size="sm" /> : <PaperPlane aria-hidden />}
              Send invitation
            </>
          )}
        </Button>
      </Form>
    </FormDialog>
  );
}
