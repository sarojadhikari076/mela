'use client';

import { ArrowRight } from '@gravity-ui/icons';
import {
  Button,
  FieldError,
  Form,
  Heading,
  Input,
  Label,
  Link,
  Paragraph,
  Spinner,
  TextField,
} from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Logo } from '@mela/ui';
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

/** The dashboard, where an account's password is set or reset: a flow an installed app can't host. */
const DASHBOARD_URL = process.env.NEXT_PUBLIC_DASHBOARD_URL ?? '';

const AUTOCOMPLETE = {
  email: 'username',
  password: 'current-password',
  code: 'one-time-code',
} as const;

export type SignInScreenProps = {
  reason: SignedOutReason | null;
  onSignIn: (email: string, password: string, code?: string) => Promise<SignInResult>;
};

type SignInNoticeProps = {
  isConnecting: boolean;
  problem: string | null;
  mayUseGoogle: boolean;
};

/** Connecting is news, not a fault, so it is neutral; only a refusal is red. */
function SignInNotice({ isConnecting, problem, mayUseGoogle }: SignInNoticeProps) {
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
        {mayUseGoogle && (
          <Paragraph size="sm" className="text-inherit">
            {t.rich('googleHint', {
              link: (words) => (
                <Link
                  className="text-inherit underline"
                  href={`${DASHBOARD_URL}/security`}
                  rel="noopener"
                  target="_blank"
                >
                  {words}
                </Link>
              ),
            })}
          </Paragraph>
        )}
      </div>
    )
  );
}

/** The same account as the dashboard. Someone has to have put you on an event to see it here. */
export function SignInScreen({ reason, onSignIn }: SignInScreenProps) {
  const t = useTranslations('signIn');
  const auth = useTranslations('auth');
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

  // A server that hasn't answered yet is being asked again, and the form still works meanwhile.
  const isConnecting = problem === null && reason === 'unreachable';
  const shownProblem = problem ?? (reason === 'ended' ? t('reasons.ended') : null);
  const fields = needsCode ? (['code'] as const) : (['email', 'password'] as const);
  // Better Auth can't say an account has no password without telling anyone which emails exist,
  // so a wrong password says where a Google account sets one (UX-12, decision 793).
  const mayUseGoogle = problem === auth('byCode.INVALID_EMAIL_OR_PASSWORD');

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
        <SignInNotice
          isConnecting={isConnecting}
          mayUseGoogle={mayUseGoogle}
          problem={shownProblem}
        />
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
        {/* The arrow after the words: it means onward (decision 356). */}
        <Button fullWidth isPending={formState.isSubmitting} size="lg" type="submit">
          {({ isPending }) => (
            <>
              {needsCode ? t('verify') : t('submit')}
              {isPending ? <Spinner color="current" size="sm" /> : <ArrowRight aria-hidden />}
            </>
          )}
        </Button>
        {!needsCode && (
          <Link
            className="self-center text-sm"
            href={`${DASHBOARD_URL}/forgot-password`}
            rel="noopener"
            target="_blank"
          >
            {t('forgot')}
          </Link>
        )}
      </Form>
    </main>
  );
}
