'use client';

import { ArrowRight } from '@gravity-ui/icons';
import { FieldError, Form, Heading, Input, Label, Paragraph, TextField } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Logo, PendingButton } from '@mela/ui';
import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

import type { SignedOutReason, SignInResult } from '../lib/use-session';

/** Made where the words are known, because a schema's own message beats any error map. */
export type FieldMessages = { email: string; password: string };

function fieldsSchemaWith(messages: FieldMessages) {
  return z.object({
    email: z.string().trim().toLowerCase().pipe(z.email(messages.email)),
    password: z.string().min(1, messages.password),
    // Only asked once the password was right and the account has 2FA.
    code: z.string().transform((code) => code.replace(/\s/g, '')),
  });
}

type FieldsSchema = ReturnType<typeof fieldsSchemaWith>;
type Fields = z.infer<FieldsSchema>;

const AUTOCOMPLETE = {
  email: 'username',
  password: 'current-password',
  code: 'one-time-code',
} as const;

export type SignInScreenProps = {
  reason: SignedOutReason | null;
  onSignIn: (email: string, password: string, code?: string) => Promise<SignInResult>;
};

/** The same account as the dashboard. Someone has to have put you on an event to see it here. */
export function SignInScreen({ reason, onSignIn }: SignInScreenProps) {
  const t = useTranslations('signIn');
  const schema = useMemo(
    () => fieldsSchemaWith({ email: t('emailError'), password: t('passwordError') }),
    [t],
  );
  // Said in the language it is shown in, which can change once the account's is known.
  const [problem, setProblem] = useState<string | null>(null);
  const [needsCode, setNeedsCode] = useState(false);
  const { control, handleSubmit, formState } = useForm<z.input<FieldsSchema>, unknown, Fields>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '', code: '' },
  });

  const submit = handleSubmit(async ({ email, password, code }) => {
    if (needsCode && !/^\d{6}$/.test(code)) {
      setProblem(t('codeError'));
      return;
    }

    const result = await onSignIn(email, password, needsCode ? code : undefined);

    setProblem(result.problem);
    setNeedsCode(result.needsCode);
  });

  const shownProblem = problem ?? (reason ? t(`reasons.${reason}`) : null);
  const fields = needsCode ? (['code'] as const) : (['email', 'password'] as const);

  return (
    <main
      className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-8 p-6"
      id="main"
    >
      <div className="flex flex-col gap-3">
        <Logo />
        <Heading level={1} className="text-3xl font-bold">
          {t('heading')}
        </Heading>
        <Paragraph className="text-muted">{t('lead')}</Paragraph>
      </div>
      <Form
        className="flex flex-col gap-4"
        validationBehavior="aria"
        onSubmit={(event) => void submit(event)}
      >
        {shownProblem && (
          <Paragraph
            className="rounded-lg bg-danger-soft p-3 text-danger-soft-foreground"
            role="alert"
          >
            {shownProblem}
          </Paragraph>
        )}
        {needsCode && <Paragraph className="text-muted">{t('codeLead')}</Paragraph>}
        {fields.map((name) => (
          <Controller
            key={name}
            control={control}
            name={name}
            render={({ field, fieldState }) => (
              <TextField
                fullWidth
                isInvalid={fieldState.invalid}
                isRequired
                name={field.name}
                type={name === 'code' ? 'text' : name}
                validationBehavior="aria"
                value={field.value}
                onBlur={field.onBlur}
                onChange={field.onChange}
              >
                <Label>{t(name)}</Label>
                <Input
                  ref={field.ref}
                  autoComplete={AUTOCOMPLETE[name]}
                  {...(name === 'code' && { autoFocus: true, inputMode: 'numeric' as const })}
                />
                <FieldError>{fieldState.error?.message}</FieldError>
              </TextField>
            )}
          />
        ))}
        <PendingButton
          icon={ArrowRight}
          fullWidth
          isPending={formState.isSubmitting}
          size="lg"
          type="submit"
        >
          {needsCode ? t('verify') : t('submit')}
        </PendingButton>
      </Form>
    </main>
  );
}
