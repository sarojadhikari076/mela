'use client';

import { FloppyDisk } from '@gravity-ui/icons';
import { Button, Form, Spinner, toast } from '@heroui/react';
import { attempt, organizationsControllerChangeRole } from '@ticketpulse/api-client';
import type { InvitableRole, Member, OrganizationRole } from '@ticketpulse/contracts';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';
import { FormDialog } from '../../shared/forms/form-dialog';
import { FormError } from '../../shared/forms/form-error';
import { FormSelectField } from '../../shared/forms/form-select-field';

import { roleOptions } from './role-field';

export type ChangeRoleDialogProps = {
  organizationId: string;
  actorRole: OrganizationRole;
  member: Member;
  onClose: () => void;
};

type RoleFormValues = { role: InvitableRole };

export function ChangeRoleDialog({
  organizationId,
  actorRole,
  member,
  onClose,
}: ChangeRoleDialogProps) {
  const router = useRouter();
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<RoleFormValues>({
    defaultValues: { role: member.role as InvitableRole },
  });

  async function save({ role }: RoleFormValues) {
    setProblem(null);

    const result = await attempt(() =>
      organizationsControllerChangeRole({
        client: browserApi,
        path: { orgId: organizationId, memberId: member.id },
        body: { role },
      }),
    );

    if (!result.ok) {
      setProblem(result.message);
      return;
    }

    toast.success(`${member.name}'s role changed`);
    onClose();
    router.refresh();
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
