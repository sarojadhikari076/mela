import { zodResolver } from '@hookform/resolvers/zod';
import { inviteMemberSchema, type InviteMemberInput } from '@mela/contracts';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { useController, useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { useDiscardGuard } from '../../shared/discard-guard';
import { FormField, Notice } from '../../shared/form-parts';
import { SelectField, type SelectOptionItem } from '../../shared/select-field';

const RESOLVER = zodResolver(inviteMemberSchema);

export type InviteFormProps = {
  /** The roles this person may hand out, each with what it may do. */
  roles: readonly SelectOptionItem[];
  /** Null once sent, else why not. */
  onSend: (values: InviteMemberInput) => Promise<string | null>;
};

/**
 * Someone invited to the team (decision 1018), as the dashboard's Invite someone: their address,
 * the keyboard up on it, and their role with what it may do; an event manager unless chosen.
 */
export function InviteForm({ roles, onSend }: InviteFormProps) {
  const t = useTranslations('team.invite');
  const words = useTranslations('teamApp');
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<InviteMemberInput>({
    resolver: RESOLVER,
    defaultValues: { email: '', role: 'event_manager' },
  });
  useDiscardGuard(formState);
  const {
    field: { value: role, onChange: onRole },
  } = useController({ control, name: 'role' });
  const submit = handleSubmit(async (values) => {
    setProblem(null);
    setProblem(await onSend({ ...values, email: values.email.trim() }));
  });

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormField
        autoFocus
        control={control}
        description={words('emailHint')}
        kind="theirEmail"
        label={t('email')}
        name="email"
      />
      <SelectField label={t('role')} onChange={onRole} options={roles} value={role} />
      <Button
        isDisabled={formState.isSubmitting}
        onPress={() => {
          void submit();
        }}
      >
        {t('submit')}
      </Button>
    </View>
  );
}
