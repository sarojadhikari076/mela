'use client';

import { PaperPlane } from '@gravity-ui/icons';
import { toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, invitationsControllerInvite } from '@mela/api-client';
import { inviteMemberSchema, type InviteMemberInput, type OrganizationRole } from '@mela/contracts';
import { Form, FormSheet, FormTextField, PendingButton, Problem } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { useResolver } from '../../lib/browser/use-resolver';
import { FormSelectField } from '../../shared/forms/form-select-field';
import { useOffers } from '../../shared/plan/plan-provider';

import { roleOptions } from './role-field';

const RESOLVER = zodResolver(inviteMemberSchema);

export type InviteDialogProps = {
  organizationId: string;
  actorRole: OrganizationRole;
  onClose: () => void;
};

export function InviteDialog({ organizationId, actorRole, onClose }: InviteDialogProps) {
  const t = useTranslations('team.invite');
  const sayProblem = useProblem();
  const team = useTranslations('team');
  const roles = useTranslations('roles');
  const offers = useOffers();
  const router = useRouter();
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<InviteMemberInput>({
    resolver: useResolver(RESOLVER),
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
      setProblem(result.ok ? null : sayProblem(result));
      return;
    }

    toast.success(t('sent', { email: result.data.email }));
    onClose();
    router.refresh();
  }

  return (
    <FormSheet title={t('title')} onClose={onClose}>
      <Form
        className="flex flex-col gap-4"
        validationBehavior="aria"
        onSubmit={(event) => void handleSubmit(invite)(event)}
      >
        <FormTextField
          control={control}
          name="email"
          label={t('email')}
          type="email"
          autoComplete="off"
        />
        <FormSelectField
          control={control}
          name="role"
          label={t('role')}
          options={roleOptions(actorRole, { team, roles }, offers)}
        />
        {problem && <Problem message={problem} />}
        <PendingButton icon={PaperPlane} fullWidth type="submit" isPending={formState.isSubmitting}>
          {t('submit')}
        </PendingButton>
      </Form>
    </FormSheet>
  );
}
