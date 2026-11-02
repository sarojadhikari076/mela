'use client';

import { FloppyDisk } from '@gravity-ui/icons';
import { Button, Form, Spinner, toast } from '@heroui/react';
import { organizationsControllerChangeRole } from '@ticketpulse/api-client';
import type { InvitableRole, Member, OrganizationRole } from '@ticketpulse/contracts';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { browserApi } from '../../lib/browser-api';
import { FormError } from '../form-error';
import { FormSelectField } from '../form-select-field';
import { FormDialog } from '../tickets/form-dialog';
import { roleOptions } from './role-field';

const UNREACHABLE = "We couldn't reach the server. Nothing has changed.";

export function ChangeRoleDialog({
  organizationId,
  actorRole,
  member,
  onClose,
}: {
  organizationId: string;
  actorRole: OrganizationRole;
  member: Member;
  onClose: () => void;
}) {
  const router = useRouter();
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<{ role: InvitableRole }>({
    defaultValues: { role: member.role as InvitableRole },
  });

  async function save({ role }: { role: InvitableRole }) {
    setProblem(null);

    try {
      const { response, error } = await organizationsControllerChangeRole({
        client: browserApi,
        path: { orgId: organizationId, memberId: member.id },
        body: { role },
      });

      if (!response?.ok) {
        setProblem((error as { title?: string } | undefined)?.title ?? UNREACHABLE);
        return;
      }

      toast.success(`${member.name}'s role changed`);
      onClose();
      router.refresh();
    } catch {
      setProblem(UNREACHABLE);
    }
  }

  return (
    <FormDialog title={`Change ${member.name}'s role`} onClose={onClose}>
      <Form
        className="flex flex-col gap-4 p-1"
        validationBehavior="aria"
        onSubmit={(event) => void handleSubmit(save)(event)}
      >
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
              {isPending ? <Spinner color="current" size="sm" /> : <FloppyDisk aria-hidden />}
              Save role
            </>
          )}
        </Button>
      </Form>
    </FormDialog>
  );
}
