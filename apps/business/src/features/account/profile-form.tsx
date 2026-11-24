import { zodResolver } from '@hookform/resolvers/zod';
import { signUpSchema } from '@mela/contracts';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { useDiscardGuard } from '../../shared/discard-guard';
import { FormField, FormGroup, Notice } from '../../shared/form-parts';

const profileSchema = signUpSchema.pick({ name: true });
const RESOLVER = zodResolver(profileSchema);

export type ProfileFormProps = {
  name: string;
  /** How they sign in, which their teams see beside their name; changed on the web alone. */
  email: string;
  /** Null once saved, else why not. */
  onSend: (name: string) => Promise<string | null>;
};

/**
 * Who the person is to their teams (decision 598), as the dashboard's Account › Profile: their
 * name, the keyboard up on it, and the address they sign in with under it, as a row of a group
 * (decision 1080).
 */
export function ProfileForm({ name, email, onSend }: ProfileFormProps) {
  const t = useTranslations('profile');
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm({
    resolver: RESOLVER,
    defaultValues: { name },
  });
  useDiscardGuard(formState);
  const submit = handleSubmit(async (values) => {
    setProblem(null);
    setProblem(await onSend(values.name.trim()));
  });

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormGroup footer={t('emailNote', { email })}>
        <FormField
          autoFocus
          control={control}
          kind="familyName"
          label={t('name')}
          name="name"
          onReturn={{ send: () => void submit() }}
        />
      </FormGroup>
      <Button
        isDisabled={formState.isSubmitting || !formState.isDirty}
        onPress={() => {
          void submit();
        }}
      >
        {formState.isSubmitting ? t('saving') : t('save')}
      </Button>
    </View>
  );
}
