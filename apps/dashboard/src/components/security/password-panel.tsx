'use client';

import { Envelope, Key, Pencil } from '@gravity-ui/icons';
import { Button, Form, Paragraph, Spinner, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  changePasswordSchema,
  PASSWORD_MIN_LENGTH,
  type ChangePasswordInput,
} from '@ticketpulse/contracts';
import { FormTextField } from '@ticketpulse/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { authClient, runAuthCall } from '../../lib/browser/auth-client';
import { FormError } from '../../shared/forms/form-error';
import { Panel } from '../../shared/panel';

const EMPTY: ChangePasswordInput = { currentPassword: '', password: '', confirmPassword: '' };

export type ChangePasswordFormProps = { onDone: () => void };

function ChangePasswordForm({ onDone }: ChangePasswordFormProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState, setFocus } = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: EMPTY,
    mode: 'onTouched',
  });

  async function save({ currentPassword, password }: ChangePasswordInput) {
    setError(null);

    const failure = await runAuthCall(() =>
      // The API signs out every other session whatever this says. Decision 261.
      authClient.changePassword({
        currentPassword,
        newPassword: password,
        revokeOtherSessions: true,
      }),
    );

    if (failure) {
      setError(failure);
      setFocus('currentPassword');
      return;
    }

    toast.success('Password changed. Other devices are signed out.');
    onDone();
    router.refresh();
  }

  return (
    <Form
      aria-label="Change password"
      className="flex max-w-md flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(event) => void handleSubmit(save)(event)}
    >
      {error && <FormError message={error} />}
      <FormTextField
        autoComplete="current-password"
        control={control}
        label="Current password"
        name="currentPassword"
        type="password"
      />
      <FormTextField
        autoComplete="new-password"
        control={control}
        description={`At least ${String(PASSWORD_MIN_LENGTH)} characters.`}
        label="New password"
        name="password"
        type="password"
      />
      <FormTextField
        autoComplete="new-password"
        control={control}
        label="Type it again"
        name="confirmPassword"
        type="password"
      />
      <Paragraph size="sm" className="text-muted">
        You stay signed in here. Every other device is signed out, and we email you to say it
        changed.
      </Paragraph>
      <div className="flex gap-2">
        <Button isPending={formState.isSubmitting} type="submit">
          {({ isPending }) => (
            <>
              {isPending ? <Spinner color="current" size="sm" /> : <Key aria-hidden />}
              Change password
            </>
          )}
        </Button>
        <Button variant="ghost" onPress={onDone}>
          Cancel
        </Button>
      </div>
    </Form>
  );
}

export type AddPasswordProps = { email: string };

/** Someone who only uses Google or Apple proves they own the address, as a reset does. */
function AddPassword({ email }: AddPasswordProps) {
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setState('sending');
    setError(null);

    const failure = await runAuthCall(() =>
      authClient.requestPasswordReset({
        email,
        redirectTo: `${window.location.origin}/reset-password`,
      }),
    );

    if (failure) {
      setError(failure);
      setState('idle');
      return;
    }

    setState('sent');
  }

  if (state === 'sent') {
    return (
      <Paragraph size="sm" role="status">
        We’ve emailed a link to {email}. Open it within 30 minutes to choose a password.
      </Paragraph>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {error && <FormError message={error} />}
      <Paragraph size="sm">
        You sign in with Google or Apple, so there’s no password yet. Add one to sign in without
        them. We email a link to {email} first, to check it’s you.
      </Paragraph>
      <Button
        className="self-start"
        isPending={state === 'sending'}
        size="sm"
        variant="secondary"
        onPress={() => void send()}
      >
        {({ isPending }) => (
          <>
            {isPending ? <Spinner color="current" size="sm" /> : <Envelope aria-hidden />}
            Email me a link
          </>
        )}
      </Button>
    </div>
  );
}

export type PasswordPanelProps = { email: string; hasPassword: boolean };

export function PasswordPanel({ email, hasPassword }: PasswordPanelProps) {
  const [isChanging, setIsChanging] = useState(false);

  return (
    <Panel
      title="Password"
      description={hasPassword ? 'Change it here if you think someone else knows it.' : undefined}
      action={
        hasPassword &&
        !isChanging && (
          <Button
            size="sm"
            variant="secondary"
            onPress={() => {
              setIsChanging(true);
            }}
          >
            <Pencil aria-hidden />
            Change
          </Button>
        )
      }
    >
      {!hasPassword ? (
        <AddPassword email={email} />
      ) : isChanging ? (
        <ChangePasswordForm
          onDone={() => {
            setIsChanging(false);
          }}
        />
      ) : null}
    </Panel>
  );
}
