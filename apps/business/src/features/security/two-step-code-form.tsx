import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

import { FormField, FormGroup, Notice } from '../../shared/form-parts';

/** Spaces are allowed, because people copy codes as the app shows them. */
const schema = z.object({
  code: z
    .string()
    .transform((code) => code.replace(/\s/g, ''))
    .pipe(z.string().min(1)),
});
const RESOLVER = zodResolver(schema);

export type TwoStepCodeFormProps = {
  /** Null once the code is in and the session has passed, else why not. */
  onVerify: (code: string) => Promise<string | null>;
};

/**
 * What a session made by a code is asked once its role needs two-step (ADR 0015, doc 23): the
 * six digits the authenticator app shows, or a backup code. It lies in a sheet over whichever
 * screen met the refusal, and closes when the session has passed.
 */
export function TwoStepCodeForm({ onVerify }: TwoStepCodeFormProps) {
  const t = useTranslations('security.verify');
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm({
    resolver: RESOLVER,
    defaultValues: { code: '' },
  });
  const submit = handleSubmit(async ({ code }) => {
    setProblem(null);
    setProblem(await onVerify(code));
  });

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormGroup footer={t('hint')}>
        <FormField
          autoFocus
          control={control}
          kind="code"
          label={t('codeLabel')}
          name="code"
          onReturn={{ send: () => void submit() }}
          placeholder="123 456"
        />
      </FormGroup>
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
