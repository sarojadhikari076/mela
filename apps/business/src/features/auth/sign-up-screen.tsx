import { zodResolver } from '@hookform/resolvers/zod';
import { PASSWORD_MIN_LENGTH, signUpSchema, type SignUpInput } from '@mela/contracts';
import { AuthFrame } from '@mela/native/ui/auth-frame';
import { IconTile } from '@mela/native/ui/icon-tile';
import { MelaMark } from '@mela/native/ui/mark';
import { Button, LinkButton } from 'heroui-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

import { FormField, Notice } from '../../shared/form-parts';

const RESOLVER = zodResolver(signUpSchema);

const codeSchema = z.object({ code: z.string().regex(/^\d{6}$/) });

const CODE_RESOLVER = zodResolver(codeSchema);

export type SignUpScreenProps = {
  /** Null once the account is made and its code emailed, else why not. */
  onSignUp: (values: SignUpInput) => Promise<string | null>;
  /** Null once the address is confirmed and the app is signed in, else why not. */
  onVerify: (values: SignUpInput, code: string) => Promise<string | null>;
  /** Null once a new code is on its way. */
  onResend: (email: string) => Promise<string | null>;
  onSignIn: () => void;
  /** What creating an account agrees to, each page on the web. */
  onOpenTerms: (page: 'organiser-terms' | 'privacy') => void;
};

type DetailsProps = Pick<SignUpScreenProps, 'onSignIn' | 'onOpenTerms'> & {
  onSent: (values: SignUpInput) => Promise<string | null>;
};

/** Name, address and password, Return moving down them, and what creating it agrees to. */
function Details({ onSent, onSignIn, onOpenTerms }: DetailsProps) {
  const t = useTranslations('signUp');
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState, setFocus } = useForm<SignUpInput>({
    resolver: RESOLVER,
    defaultValues: { name: '', email: '', password: '' },
  });
  const submit = handleSubmit(async (values) => {
    setProblem(null);
    setProblem(await onSent(values));
  });

  return (
    <>
      <View className="gap-4">
        {problem !== null && <Notice status="danger" title={problem} />}
        <FormField
          autoFocus
          control={control}
          kind="name"
          label={t('name')}
          name="name"
          onReturn={{
            next: () => {
              setFocus('email');
            },
          }}
        />
        <FormField
          control={control}
          kind="email"
          label={t('email')}
          name="email"
          onReturn={{
            next: () => {
              setFocus('password');
            },
          }}
        />
        <FormField
          control={control}
          description={t('passwordHint', { count: PASSWORD_MIN_LENGTH })}
          kind="newPassword"
          label={t('password')}
          name="password"
          onReturn={{ send: () => void submit() }}
        />
      </View>
      <View className="gap-2">
        <Button isDisabled={formState.isSubmitting} onPress={() => void submit()} size="lg">
          {t('submit')}
        </Button>
        <View className="flex-row flex-wrap justify-center gap-x-4">
          <LinkButton
            onPress={() => {
              onOpenTerms('organiser-terms');
            }}
            size="sm"
          >
            {t('terms')}
          </LinkButton>
          <LinkButton
            onPress={() => {
              onOpenTerms('privacy');
            }}
            size="sm"
          >
            {t('privacy')}
          </LinkButton>
        </View>
        <Button onPress={onSignIn} size="lg" variant="ghost">
          {t('haveAccount')}
        </Button>
      </View>
    </>
  );
}

type CodeStepProps = Pick<SignUpScreenProps, 'onVerify' | 'onResend'> & {
  sentTo: SignUpInput;
  onChangeEmail: () => void;
};

/** The six digits from the email, sent on the sixth, with a new code or another address a tap away. */
function CodeStep({ sentTo, onVerify, onResend, onChangeEmail }: CodeStepProps) {
  const t = useTranslations('signUp');
  const [problem, setProblem] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm({
    resolver: CODE_RESOLVER,
    defaultValues: { code: '' },
  });
  const submit = handleSubmit(async ({ code }) => {
    setProblem(null);
    setProblem(await onVerify(sentTo, code));
  });

  return (
    <>
      <View className="gap-4">
        {problem !== null && <Notice status="danger" title={problem} />}
        {note !== null && <Notice status="success" title={note} />}
        <FormField
          autoFocus
          control={control}
          kind="code"
          label={t('code')}
          name="code"
          onReturn={{ send: () => void submit() }}
        />
      </View>
      <View className="gap-2">
        <Button isDisabled={formState.isSubmitting} onPress={() => void submit()} size="lg">
          {t('verify')}
        </Button>
        <Button
          onPress={() => {
            setNote(null);
            void onResend(sentTo.email).then((answer) => {
              setProblem(answer);
              setNote(answer === null ? t('resent') : null);
            });
          }}
          size="lg"
          variant="ghost"
        >
          {t('resend')}
        </Button>
        <Button onPress={onChangeEmail} size="lg" variant="ghost">
          {t('changeEmail')}
        </Button>
      </View>
    </>
  );
}

/**
 * A new account on the phone (decision 1022), as the dashboard's sign-up (decision 761): name,
 * address and password, then the code emailed to the address on the same screen, then signed in
 * with what was typed, so the person goes straight on to set up their organisation.
 */
export function SignUpScreen(props: SignUpScreenProps) {
  const t = useTranslations('signUp');
  const [sentTo, setSentTo] = useState<SignUpInput | null>(null);

  return (
    <AuthFrame
      lead={sentTo === null ? t('lead') : t('codeLead', { email: sentTo.email })}
      mark={sentTo === null ? <MelaMark /> : <IconTile name="mail" size="lg" />}
      title={sentTo === null ? t('heading') : t('codeHeading')}
    >
      {sentTo === null ? (
        <Details
          onOpenTerms={props.onOpenTerms}
          onSent={async (values) => {
            const problem = await props.onSignUp(values);

            if (problem === null) {
              setSentTo(values);
            }

            return problem;
          }}
          onSignIn={props.onSignIn}
        />
      ) : (
        <CodeStep
          onChangeEmail={() => {
            setSentTo(null);
          }}
          onResend={props.onResend}
          onVerify={props.onVerify}
          sentTo={sentTo}
        />
      )}
    </AuthFrame>
  );
}
