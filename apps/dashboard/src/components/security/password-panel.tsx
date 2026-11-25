'use client';

import { Envelope, Key, Pencil } from '@gravity-ui/icons';
import { Button, Paragraph, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  changePasswordSchema,
  PASSWORD_MIN_LENGTH,
  type ChangePasswordInput,
} from '@mela/contracts';
import { Form, FormTextField, PendingButton, Problem, useFocusOnChange } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { authClient } from '../../lib/browser/auth-client';
import { useAuthCalls } from '../../lib/browser/use-auth-calls';
import { useResolver } from '../../lib/browser/use-resolver';
import { Panel } from '../../shared/panel';

const RESOLVER = zodResolver(changePasswordSchema);

const EMPTY: ChangePasswordInput = { currentPassword: '', password: '', confirmPassword: '' };

export type ChangePasswordFormProps = { onDone: () => void };

function ChangePasswordForm({ onDone }: ChangePasswordFormProps) {
  const t = useTranslations('security');
  const { runAuthCall } = useAuthCalls();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState, setFocus } = useForm<ChangePasswordInput>({
    resolver: useResolver(RESOLVER),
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

    toast.success(t('password.changed'));
    onDone();
    router.refresh();
  }

  return (
    <Form
      aria-label={t('password.formLabel')}
      className="flex max-w-md flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(event) => void handleSubmit(save)(event)}
    >
      {error && <Problem message={error} />}
      <FormTextField
        autoComplete="current-password"
        control={control}
        label={t('password.current')}
        name="currentPassword"
        type="password"
      />
      <FormTextField
        autoComplete="new-password"
        control={control}
        description={t('password.newHint', { count: PASSWORD_MIN_LENGTH })}
        label={t('password.new')}
        name="password"
        type="password"
      />
      <FormTextField
        autoComplete="new-password"
        control={control}
        label={t('password.again')}
        name="confirmPassword"
        type="password"
      />
      <Paragraph size="sm" className="text-muted">
        {t('password.note')}
      </Paragraph>
      <div className="flex gap-2">
        <PendingButton icon={Key} isPending={formState.isSubmitting} type="submit">
          {t('password.submit')}
        </PendingButton>
        <Button variant="tertiary" onPress={onDone}>
          {t('cancel')}
        </Button>
      </div>
    </Form>
  );
}

export type AddPasswordProps = { email: string };

/** Someone who only uses Google or Apple proves they own the address, as a reset does. */
function AddPassword({ email }: AddPasswordProps) {
  const t = useTranslations('security.password');
  const { runAuthCall } = useAuthCalls();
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
        {t('linkSent', { email })}
      </Paragraph>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {error && <Problem message={error} />}
      <Paragraph size="sm">{t('none', { email })}</Paragraph>
      <PendingButton
        icon={Envelope}
        className="self-start"
        isPending={state === 'sending'}
        size="sm"
        variant="secondary"
        onPress={() => void send()}
      >
        {t('emailLink')}
      </PendingButton>
    </div>
  );
}

export type PasswordPanelProps = {
  email: string;
  hasPassword: boolean;
  /** An account made by a texted code, which signs in by it and has no address (decision 1123). */
  mobile?: string | null;
};

export function PasswordPanel({ email, hasPassword, mobile = null }: PasswordPanelProps) {
  const t = useTranslations('security.password');
  const [isChanging, setIsChanging] = useState(false);
  const heading = useFocusOnChange(isChanging);

  return (
    <Panel
      headingRef={heading}
      title={t('title')}
      description={hasPassword ? t('description') : undefined}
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
            {t('change')}
          </Button>
        )
      }
    >
      {!hasPassword && mobile ? (
        <Paragraph size="sm">{t('byMobile', { mobile })}</Paragraph>
      ) : !hasPassword ? (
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
