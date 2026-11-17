'use client';

import { FloppyDisk } from '@gravity-ui/icons';
import { Form, toast } from '@heroui/react';
import { attempt, organizationsControllerChangeRole } from '@mela/api-client';
import type { InvitableRole, Member, OrganizationRole } from '@mela/contracts';
import { FormSheet, Problem, PendingButton } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { FormSelectField } from '../../shared/forms/form-select-field';
import { useOffers } from '../../shared/plan/plan-provider';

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
  const t = useTranslations('team.changeRole');
  const sayProblem = useProblem();
  const team = useTranslations('team');
  const roles = useTranslations('roles');
  const offers = useOffers();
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
      setProblem(sayProblem(result));
      return;
    }

    toast.success(t('saved', { name: member.name }));
    onClose();
    router.refresh();
  }

  return (
    <FormSheet title={t('title', { name: member.name })} onClose={onClose}>
      <Form
        className="flex flex-col gap-4"
        validationBehavior="aria"
        onSubmit={(event) => void handleSubmit(save)(event)}
      >
        <FormSelectField
          control={control}
          name="role"
          label={t('role')}
          options={roleOptions(actorRole, { team, roles }, offers)}
        />
        {problem && <Problem message={problem} />}
        <PendingButton icon={FloppyDisk} fullWidth type="submit" isPending={formState.isSubmitting}>
          {t('submit')}
        </PendingButton>
      </Form>
    </FormSheet>
  );
}
