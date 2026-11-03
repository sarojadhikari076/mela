'use client';

import { ArrowRight } from '@gravity-ui/icons';
import { Button, FieldError, Form, Input, Label, Spinner, TextField } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Logo } from '@ticketpulse/ui';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';

const fieldsSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Enter your email address')),
  password: z.string().min(1, 'Enter your password'),
});

type Fields = z.infer<typeof fieldsSchema>;

/** The same account as the dashboard. Someone has to have put you on an event to see it here. */
export function SignInScreen({
  reason,
  onSignIn,
}: {
  reason: string | null;
  onSignIn: (email: string, password: string) => Promise<string | null>;
}) {
  const [problem, setProblem] = useState<string | null>(reason);
  const { control, handleSubmit, formState } = useForm<Fields>({
    resolver: zodResolver(fieldsSchema),
    defaultValues: { email: '', password: '' },
  });

  const submit = handleSubmit(async ({ email, password }) => {
    setProblem(await onSignIn(email, password));
  });

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-8 p-6">
      <div className="flex flex-col gap-3">
        <Logo />
        <h1 className="text-3xl font-bold">Door scanner</h1>
        <p className="text-neutral-300">
          Sign in with your TicketPulse account. You’ll see the events you’ve been put on.
        </p>
      </div>
      <Form
        className="flex flex-col gap-4"
        validationBehavior="aria"
        onSubmit={(event) => void submit(event)}
      >
        {problem && (
          <p className="rounded-lg bg-red-900/60 p-3" role="alert">
            {problem}
          </p>
        )}
        {(['email', 'password'] as const).map((name) => (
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
                type={name}
                validationBehavior="aria"
                value={field.value}
                onBlur={field.onBlur}
                onChange={field.onChange}
              >
                <Label>{name === 'email' ? 'Email' : 'Password'}</Label>
                <Input
                  ref={field.ref}
                  autoComplete={name === 'email' ? 'username' : 'current-password'}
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
              Sign in
            </>
          )}
        </Button>
      </Form>
    </main>
  );
}
