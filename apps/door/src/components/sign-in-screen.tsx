'use client';

import { ArrowRight } from '@gravity-ui/icons';
import { Button, FieldError, Input, Label, Paragraph, Spinner, TextField } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Form, Logo, PageTitle } from '@mela/ui';
import { useMemo, useState } from 'react';
import { Controller, useForm, type Control } from 'react-hook-form';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

import type { SignedOutReason } from '../lib/use-session';

/** Made where the words are known, because a schema's own message beats any error map. */
export type FieldMessages = { email: string; code: string };

function fieldsSchemaWith(messages: FieldMessages) {
  return z.object({
    email: z.string().trim().toLowerCase().pipe(z.email(messages.email)),
    // Only asked once the code is on its way, and checked then.
    code: z.string().transform((code) => code.replace(/\s/g, '')),
  });
}

type FieldsSchema = ReturnType<typeof fieldsSchemaWith>;
type Fields = z.infer<FieldsSchema>;

const AUTOCOMPLETE = { email: 'username', code: 'one-time-code' } as const;

/** Better Auth's sign-in codes are six digits. */
const CODE = /^\d{6}$/;

export type SignInScreenProps = {
  reason: SignedOutReason | null;
  /** Null once a code is on its way to the address, else why not. */
  onSendCode: (email: string) => Promise<string | null>;
  /** Null once signed in with the emailed code, else why not. */
  onSignIn: (email: string, code: string) => Promise<string | null>;
};

type SignInNoticeProps = { isConnecting: boolean; problem: string | null };

/** Connecting is news, not a fault, so it is neutral; only a refusal is red. */
function SignInNotice({ isConnecting, problem }: SignInNoticeProps) {
  const t = useTranslations('signIn');

  if (isConnecting) {
    return (
      <Paragraph
        className="flex items-center gap-3 rounded-lg bg-surface p-3 text-muted"
        role="status"
      >
        <Spinner color="current" size="sm" />
        {t('reasons.unreachable')}
      </Paragraph>
    );
  }

  return (
    problem && (
      <div
        className="flex flex-col gap-1 rounded-lg bg-danger-soft p-3 text-danger-soft-foreground"
        role="alert"
      >
        <Paragraph className="text-inherit">{problem}</Paragraph>
      </div>
    )
  );
}

type StepFieldProps = {
  control: Control<z.input<FieldsSchema>, unknown, Fields>;
  name: 'email' | 'code';
};

/** The one thing this step asks for: the address, then the code. */
function StepField({ control, name }: StepFieldProps) {
  const t = useTranslations('signIn');

  return (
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
          type={name === 'code' ? 'text' : 'email'}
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
  );
}

/**
 * The same account as the dashboard (ADR 0015): the address, then the six-digit code emailed to
 * it, with no password to remember at a gate. Someone has to have put you on an event to see it.
 */
export function SignInScreen({ reason, onSendCode, onSignIn }: SignInScreenProps) {
  const t = useTranslations('signIn');
  const schema = useMemo(
    () => fieldsSchemaWith({ email: t('emailError'), code: t('codeError') }),
    [t],
  );
  // Said in the language it is shown in, which can change once the account's is known.
  const [problem, setProblem] = useState<string | null>(null);
  const [isSent, setIsSent] = useState(false);
  const { control, handleSubmit, formState, getValues } = useForm<
    z.input<FieldsSchema>,
    unknown,
    Fields
  >({
    resolver: zodResolver(schema),
    defaultValues: { email: '', code: '' },
  });

  const submit = handleSubmit(async ({ email, code }) => {
    if (!isSent) {
      const failed = await onSendCode(email);

      setProblem(failed);
      setIsSent(failed === null);
      return;
    }

    if (!CODE.test(code)) {
      setProblem(t('codeError'));
      return;
    }

    setProblem(await onSignIn(email, code));
  });

  // A server that hasn't answered yet is being asked again, and the form still works meanwhile.
  const isConnecting = problem === null && reason === 'unreachable';
  const shownProblem = problem ?? (reason === 'ended' ? t('reasons.ended') : null);
  const field = isSent ? 'code' : 'email';

  return (
    <main
      className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-8 p-6"
      id="main"
    >
      <div className="flex flex-col gap-3">
        <Logo />
        <PageTitle density="app">{t('heading')}</PageTitle>
        <Paragraph className="text-muted">{t('lead')}</Paragraph>
      </div>
      <Form
        className="flex flex-col gap-4"
        validationBehavior="aria"
        onSubmit={(event) => void submit(event)}
      >
        <SignInNotice isConnecting={isConnecting} problem={shownProblem} />
        {isSent && (
          <Paragraph className="text-muted">
            {t('codeLead', { email: getValues('email') })}
          </Paragraph>
        )}
        <StepField control={control} name={field} />
        {/* The arrow after the words: it means onward (decision 356). */}
        <Button fullWidth isPending={formState.isSubmitting} size="lg" type="submit">
          {({ isPending }) => (
            <>
              {isSent ? t('submit') : t('sendCode')}
              {isPending ? <Spinner color="current" size="sm" /> : <ArrowRight aria-hidden />}
            </>
          )}
        </Button>
        {isSent && (
          <Button
            fullWidth
            type="button"
            variant="ghost"
            onPress={() => {
              setIsSent(false);
              setProblem(null);
            }}
          >
            {t('another')}
          </Button>
        )}
      </Form>
    </main>
  );
}
