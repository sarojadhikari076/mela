import { AuthFrame } from '@mela/native/ui/auth-frame';
import { FormField, Notice } from '@mela/native/ui/form-field';
import { IconTile } from '@mela/native/ui/icon-tile';
import { MelaMark } from '@mela/native/ui/mark';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { ContactFields, useContactCode, type CodeMode } from '../../shared/use-contact-code';

import { PrimaryAction, SecondaryAction, Terms, type Step } from './sign-in-actions';
import type { SignInCalls } from './sign-in-calls';
import { useCountdown } from './use-countdown';

/** A new code may be asked for this long after the last, as the API sends one a minute (455). */
const RESEND_SECONDS = 60;

/** Better Auth's sign-in codes are six digits, by email and by text alike. */
const CODE = /^\d{6}$/;

export type SignInScreenProps = {
  calls: Pick<SignInCalls, 'sendCode' | 'signInWithCode' | 'signInWithPassword' | 'verifyTwoStep'>;
  /** Signed in: the sheet closes on whatever was open. */
  onSignedIn: () => void;
  onCancel: () => void;
  /** Mela's terms or privacy notice, on the web. */
  onRead: (page: 'terms' | 'privacy') => void;
};

/** The words over the form: what this step asks for. */
function useStepWords(step: Step, mode: CodeMode, sentTo: string) {
  const t = useTranslations('signIn');

  if (step === 'code') {
    return {
      title: t('codeTitle'),
      lead:
        mode === 'email'
          ? t('codeLeadEmail', { email: sentTo })
          : t('codeLeadPhone', { phone: sentTo }),
      mark: <IconTile name={mode === 'email' ? 'mail' : 'message'} size="lg" />,
    };
  }

  if (step === 'twoStep') {
    return {
      title: t('twoStepTitle'),
      lead: t('twoStepLead'),
      mark: <IconTile name="lock" size="lg" />,
    };
  }

  return { title: t('title'), lead: t('lead'), mark: <MelaMark /> };
}

type StepsArgs = Pick<SignInScreenProps, 'calls' | 'onSignedIn'>;

/** Each step's call: asking for a code, spending it, a password, then its second factor. */
function useSignInSteps({ calls, onSignedIn }: StepsArgs) {
  const t = useTranslations('signIn');
  const flow = useContactCode();
  const [step, setStep] = useState<Step>('contact');
  const [news, setNews] = useState<string | null>(null);
  const countdown = useCountdown();
  const code = () => flow.getValues('code').replace(/\s/g, '');

  async function sendCode(isAgain = false) {
    setNews(null);

    if (flow.isContactValid() && (await flow.run(() => calls.sendCode(flow.contact()))) !== null) {
      countdown.start(RESEND_SECONDS);
      flow.markSent();
      setStep('code');
      setNews(isAgain ? t('resent') : null);
    }
  }

  async function submitCode() {
    if (!CODE.test(code())) {
      flow.setError('code', { message: t('codeError') });
    } else if ((await flow.run(() => calls.signInWithCode(flow.contact(), code()))) !== null) {
      onSignedIn();
    }
  }

  async function submitPassword() {
    const password = flow.getValues('password');

    if (!flow.isContactValid()) {
      return;
    }

    if (password === '') {
      flow.setError('password', { message: t('passwordError') });
      return;
    }

    const email = flow.getValues('email').trim().toLowerCase();
    const outcome = await flow.run(() => calls.signInWithPassword(email, password));

    if (outcome?.needsTwoStep === true) {
      setStep('twoStep');
    } else if (outcome !== null) {
      onSignedIn();
    }
  }

  async function submitTwoStep() {
    if (code() === '') {
      flow.setError('code', { message: t('codeError') });
    } else if ((await flow.run(() => calls.verifyTwoStep(code()))) !== null) {
      onSignedIn();
    }
  }

  const submits = {
    contact: sendCode,
    code: submitCode,
    password: submitPassword,
    twoStep: submitTwoStep,
  };

  return {
    flow,
    step,
    news,
    countdown,
    sendCode,
    submit: () => void submits[step](),
    goTo: (next: Step) => {
      setStep(next);
      setNews(null);
      flow.clearProblem();
    },
  };
}

type StepFieldsProps = Pick<ReturnType<typeof useSignInSteps>, 'flow' | 'step' | 'submit'>;

/** What the step asks for: who, the code, or a password. */
function StepFields({ flow, step, submit }: StepFieldsProps) {
  const t = useTranslations('signIn');

  if (step === 'code' || step === 'twoStep') {
    return (
      <FormField
        autoFocus
        control={flow.control}
        kind="code"
        label={t('code')}
        name="code"
        onReturn={{ send: submit }}
      />
    );
  }

  if (step === 'password') {
    return (
      <>
        <FormField control={flow.control} kind="email" label={t('email')} name="email" />
        <FormField
          autoFocus
          control={flow.control}
          kind="password"
          label={t('password')}
          name="password"
          onReturn={{ send: submit }}
        />
      </>
    );
  }

  return (
    <ContactFields
      control={flow.control}
      mode={flow.mode}
      onModeChange={flow.changeMode}
      onSend={submit}
    />
  );
}

/**
 * Signing in to Mela (decision 1034): an email or a mobile, then the six-digit code sent to it,
 * which makes the account if it's new. An email can sign in with its password instead, then
 * two-step's code where the account has it on. Every step keeps what was typed.
 */
export function SignInScreen({ calls, onSignedIn, onCancel, onRead }: SignInScreenProps) {
  const t = useTranslations('signIn');
  const { flow, step, news, countdown, goTo, sendCode, submit } = useSignInSteps({
    calls,
    onSignedIn,
  });
  const words = useStepWords(step, flow.mode, flow.sentTo);

  return (
    <AuthFrame isNews={step === 'code'} lead={words.lead} mark={words.mark} title={words.title}>
      <View className="gap-4">
        {flow.problem !== null && <Notice status="danger" title={flow.problem} />}
        {news !== null && <Notice status="success" title={news} />}
        <StepFields flow={flow} step={step} submit={submit} />
      </View>
      <View className="gap-2">
        <PrimaryAction isBusy={flow.isBusy} mode={flow.mode} onPress={submit} step={step} />
        {step === 'code' && (
          <Button
            isDisabled={flow.isBusy || countdown.seconds > 0}
            onPress={() => void sendCode(true)}
            size="lg"
            variant="ghost"
          >
            {countdown.seconds > 0 ? t('resendIn', { seconds: countdown.seconds }) : t('resend')}
          </Button>
        )}
        <SecondaryAction
          mode={flow.mode}
          onBack={() => {
            goTo('contact');
          }}
          onCancel={onCancel}
          onPassword={() => {
            goTo('password');
          }}
          step={step}
        />
      </View>
      {step === 'contact' && <Terms onRead={onRead} />}
    </AuthFrame>
  );
}
