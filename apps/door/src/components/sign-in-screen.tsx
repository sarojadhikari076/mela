'use client';

import { ArrowRight } from '@gravity-ui/icons';
import {
  Button,
  FieldError,
  Form,
  Heading,
  Input,
  Label,
  Paragraph,
  Spinner,
  TextField,
} from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Logo } from '@mela/ui';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';

import type { SignInResult } from '../lib/use-session';

const fieldsSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Enter your email address')),
  password: z.string().min(1, 'Enter your password'),
  // Only asked once the password was right and the account has 2FA.
  code: z.string().transform((code) => code.replace(/\s/g, '')),
});

type Fields = z.infer<typeof fieldsSchema>;

const LABELS = { email: 'Email', password: 'Password', code: 'Code from your app' } as const;
const AUTOCOMPLETE = {
  email: 'username',
  password: 'current-password',
  code: 'one-time-code',
} as const;

export type SignInScreenProps = {
  reason: string | null;
  onSignIn: (email: string, password: string, code?: string) => Promise<SignInResult>;
};

/** The same account as the dashboard. Someone has to have put you on an event to see it here. */
export function SignInScreen({ reason, onSignIn }: SignInScreenProps) {
  const [problem, setProblem] = useState<string | null>(reason);
  const [needsCode, setNeedsCode] = useState(false);
  const { control, handleSubmit, formState } = useForm<
    z.input<typeof fieldsSchema>,
    unknown,
    Fields
  >({
    resolver: zodResolver(fieldsSchema),
    defaultValues: { email: '', password: '', code: '' },
  });

  const submit = handleSubmit(async ({ email, password, code }) => {
    if (needsCode && !/^\d{6}$/.test(code)) {
      setProblem('Enter the 6-digit code from your authenticator app.');
      return;
    }

    const result = await onSignIn(email, password, needsCode ? code : undefined);

    setProblem(result.problem);
    setNeedsCode(result.needsCode);
  });

  const fields = needsCode ? (['code'] as const) : (['email', 'password'] as const);

  return (
    <main
      className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-8 p-6"
      id="main"
    >
      <div className="flex flex-col gap-3">
        <Logo />
        <Heading level={1} className="text-3xl font-bold">
          Door scanner
        </Heading>
        <Paragraph className="text-neutral-300">
          Sign in with your Mela account. You’ll see the events you’ve been put on.
        </Paragraph>
      </div>
      <Form
        className="flex flex-col gap-4"
        validationBehavior="aria"
        onSubmit={(event) => void submit(event)}
      >
        {problem && (
          <Paragraph className="rounded-lg bg-red-900/60 p-3" role="alert">
            {problem}
          </Paragraph>
        )}
        {needsCode && (
          <Paragraph className="text-neutral-300">
            Open your authenticator app and enter the code for Mela.
          </Paragraph>
        )}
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
                <Label>{LABELS[name]}</Label>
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
        <Button fullWidth isPending={formState.isSubmitting} size="lg" type="submit">
          {({ isPending }) => (
            <>
              {isPending ? <Spinner color="current" size="sm" /> : <ArrowRight aria-hidden />}
              {needsCode ? 'Verify' : 'Sign in'}
            </>
          )}
        </Button>
      </Form>
    </main>
  );
}
