'use client';

import { Key } from '@gravity-ui/icons';
import {
  AlertContent,
  AlertDescription,
  AlertIndicator,
  AlertRoot,
  AlertTitle,
  Form,
  toast,
} from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, myPasswordControllerSet } from '@mela/api-client';
import {
  PASSWORD_MIN_LENGTH,
  setPasswordSchema,
  signInMethodNeededOf,
  type SetPasswordInput,
  type SignInMethodNeeded,
} from '@mela/contracts';
import { FormTextField, PendingButton, Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState, type ReactElement } from 'react';
import { useForm } from 'react-hook-form';

import { browserApi } from '../lib/browser/browser-api';
import { useProblem } from '../lib/browser/use-problem';
import { useResolver } from '../lib/browser/use-resolver';

const RESOLVER = zodResolver(setPasswordSchema);

const EMPTY: SetPasswordInput = { password: '', confirmPassword: '' };

export type FirstPasswordStepProps = SignInMethodNeeded & {
  /** Called once the password is set, to carry on with what the person was doing. */
  onDone: () => void;
};

/**
 * Decision 1058: an account made by a code sets a password before it owns an organisation or joins
 * a team, here, without leaving the page it was on. A mobile's account has no address a password
 * could sign in with, so it is told to make its business account with an email instead.
 */
export function FirstPasswordStep({ canSetPassword, onDone }: FirstPasswordStepProps) {
  const t = useTranslations('security');
  const sayProblem = useProblem();
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState, setFocus } = useForm<SetPasswordInput>({
    resolver: useResolver(RESOLVER),
    defaultValues: EMPTY,
    mode: 'onTouched',
  });

  if (!canSetPassword) {
    return (
      <AlertRoot status="warning">
        <AlertIndicator />
        <AlertContent>
          <AlertTitle>{t('firstPassword.title')}</AlertTitle>
          <AlertDescription>{t('firstPassword.mobileBody')}</AlertDescription>
        </AlertContent>
      </AlertRoot>
    );
  }

  async function save({ password }: SetPasswordInput) {
    setError(null);

    const result = await attempt(() =>
      myPasswordControllerSet({ client: browserApi, body: { password } }),
    );

    if (!result.ok) {
      setError(sayProblem(result));
      setFocus('password');
      return;
    }

    toast.success(t('firstPassword.saved'));
    onDone();
  }

  return (
    <div className="flex flex-col gap-4">
      <AlertRoot status="accent">
        <AlertIndicator />
        <AlertContent>
          <AlertTitle>{t('firstPassword.title')}</AlertTitle>
          <AlertDescription>{t('firstPassword.body')}</AlertDescription>
        </AlertContent>
      </AlertRoot>
      <Form
        aria-label={t('firstPassword.formLabel')}
        className="flex flex-col gap-4"
        validationBehavior="aria"
        onSubmit={(event) => void handleSubmit(save)(event)}
      >
        {error && <Problem message={error} />}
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
        <PendingButton fullWidth icon={Key} isPending={formState.isSubmitting} type="submit">
          {t('firstPassword.submit')}
        </PendingButton>
      </Form>
    </div>
  );
}

/** A refusal as `attempt` gives one. */
type Refusal = { code: string | null; meta: unknown };

/**
 * For a form whose call can meet `SIGN_IN_METHOD_NEEDED`: `meets` reads a refusal and holds the
 * step open, and `step` draws it in the form's place, carrying on once the password is set.
 */
export function useFirstPasswordStep() {
  const [needed, setNeeded] = useState<SignInMethodNeeded | null>(null);

  return {
    meets: (refusal: Refusal): boolean => {
      const found = signInMethodNeededOf(refusal);

      setNeeded(found);

      return found !== null;
    },
    step: (carryOn: () => void): ReactElement | null =>
      needed === null ? null : (
        <FirstPasswordStep
          {...needed}
          onDone={() => {
            setNeeded(null);
            carryOn();
          }}
        />
      ),
  };
}
