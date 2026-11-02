'use client';

import { PaperPlane } from '@gravity-ui/icons';
import { Button, Form, Spinner, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { invitationsControllerInvite } from '@ticketpulse/api-client';
import {
  inviteMemberSchema,
  type InviteMemberInput,
  type OrganizationRole,
} from '@ticketpulse/contracts';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { browserApi } from '../../lib/browser-api';
import { FormError } from '../form-error';
import { FormSelectField } from '../form-select-field';
import { FormTextField } from '../form-text-field';
import { FormDialog } from '../tickets/form-dialog';
import { roleOptions } from './role-field';

const UNREACHABLE = "We couldn't reach the server. Nothing has been sent.";

export function InviteDialog({
  organizationId,
  actorRole,
  onClose,
}: {
  organizationId: string;
  actorRole: OrganizationRole;
  onClose: () => void;
}) {
  const router = useRouter();
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<InviteMemberInput>({
    resolver: zodResolver(inviteMemberSchema),
    defaultValues: { email: '', role: 'event_manager' },
    mode: 'onTouched',
  });

  async function invite(values: InviteMemberInput) {
    setProblem(null);

    try {
      const { data, error } = await invitationsControllerInvite({
        client: browserApi,
        path: { orgId: organizationId },
        body: values,
      });

      if (!data) {
        setProblem((error as { title?: string } | undefined)?.title ?? UNREACHABLE);
        return;
      }

      toast.success(`Invitation sent to ${data.email}`);
      onClose();
      router.refresh();
    } catch {
      setProblem(UNREACHABLE);
    }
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
