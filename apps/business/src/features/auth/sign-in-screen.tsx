import { ContactFields, useContactCode, type CodeMode } from '@mela/native/contact-code';
import { AuthFrame } from '@mela/native/ui/auth-frame';
import { IconTile } from '@mela/native/ui/icon-tile';
import { MelaMark } from '@mela/native/ui/mark';
import { useCountdown } from '@mela/native/use-countdown';
import { Button, LinkButton } from 'heroui-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { useCodeWords } from '../../shared/code-words';
import { FormField, Notice } from '../../shared/form-parts';

import type { SignInCalls } from './sign-in';

/** A new code may be asked for this long after the last, as the API sends one a minute (455). */
const RESEND_SECONDS = 60;

/** Better Auth's sign-in codes are six digits, by email and by text alike. */
const CODE = /^\d{6}$/;

type Step = 'contact' | 'code';

export type SignInScreenProps = {
  calls: Pick<SignInCalls, 'sendCode' | 'signInWithCode'>;
  /** The code is in and the phone holds the session: the signed-in routes take over from here. */
  onSignedIn?: () => void;
  /** In place of the app's name and promise, as for adding another account (decision 991). */
  heading?: string;
  lead?: string;
  /** A way back, for a sign-in that is not the only way into the app. */
  onCancel?: () => void;
  /** Filled in already, as for the address an invitation is for (decision 994). */
  initialEmail?: string;
  /** The other way round, for someone new to Mela, or someone who has an account already. */
  onSwitch?: { label: string; press: () => void };
  /** What making an account agrees to, each page on the web: asked of a new account's screen. */
  onOpenTerms?: (page: 'organiser-terms' | 'privacy') => void;
};

type StepWordsArgs = { step: Step; mode: CodeMode; sentTo: string } & Pick<
  SignInScreenProps,
  'heading' | 'lead'
>;

/** The words and mark over the form: what this step asks for. */
function useStepWords({ step, mode, sentTo, heading, lead }: StepWordsArgs) {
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

  return {
    title: heading ?? t('heading'),
    lead: lead ?? t('lead'),
    mark: heading === undefined ? <MelaMark /> : <IconTile name="addPerson" size="lg" />,
  };
}

type StepsArgs = Pick<SignInScreenProps, 'calls' | 'onSignedIn' | 'initialEmail'>;

/** Each step's call: asking for a code, then spending it. Every step keeps what was typed. */
function useSignInSteps({ calls, onSignedIn, initialEmail }: StepsArgs) {
  const t = useTranslations('signIn');
  const flow = useContactCode({ words: useCodeWords(), initialEmail });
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
      onSignedIn?.();
    }
  }

  return {
    flow,
    step,
    news,
    countdown,
    sendCode,
    submit: () => void (step === 'contact' ? sendCode() : submitCode()),
    back: () => {
      setStep('contact');
      setNews(null);
      flow.clearProblem();
    },
  };
}

type FooterProps = Pick<SignInScreenProps, 'onCancel' | 'onSwitch' | 'onOpenTerms'> & {
  step: Step;
  mode: CodeMode;
  onBack: () => void;
};

/** The way back from the code, or out of signing in: to another account type, or away. */
function Footer({ step, mode, onBack, onCancel, onSwitch, onOpenTerms }: FooterProps) {
  const t = useTranslations('signIn');

  if (step === 'code') {
    return (
      <Button onPress={onBack} size="lg" variant="ghost">
        {mode === 'email' ? t('backEmail') : t('backPhone')}
      </Button>
    );
  }

  return (
    <>
      {onOpenTerms && (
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
      )}
      {onSwitch && (
        <Button onPress={onSwitch.press} size="lg" variant="ghost">
          {onSwitch.label}
        </Button>
      )}
      {onCancel && (
        <Button onPress={onCancel} size="lg" variant="ghost">
          {t('cancel')}
        </Button>
      )}
    </>
  );
}

/**
 * Signing in to Mela Business, and signing up (ADR 0015): an email or a mobile, then the six-digit
 * code sent to it, which makes the account if it's new. No password anywhere. Where an account's
 * role needs two-step, the app asks for its code once the session is made (doc 23).
 */
export function SignInScreen(props: SignInScreenProps) {
  const t = useTranslations('signIn');
  const { flow, step, news, countdown, sendCode, submit, back } = useSignInSteps(props);
  const words = useStepWords({ step, mode: flow.mode, sentTo: flow.sentTo, ...props });
  const codeWords = useCodeWords();

  return (
    <AuthFrame isNews={step === 'code'} lead={words.lead} mark={words.mark} title={words.title}>
      <View className="gap-4">
        {flow.problem !== null && <Notice status="danger" title={flow.problem} />}
        {news !== null && <Notice status="success" title={news} />}
        {step === 'code' ? (
          <FormField
            autoFocus
            control={flow.control}
            kind="code"
            label={t('code')}
            name="code"
            onReturn={{ send: submit }}
          />
        ) : (
          <ContactFields
            control={flow.control}
            mode={flow.mode}
            onModeChange={flow.changeMode}
            onSend={submit}
            words={codeWords}
          />
        )}
      </View>
      <View className="gap-2">
        <Button isDisabled={flow.isBusy} onPress={submit} size="lg">
          {step === 'contact'
            ? flow.mode === 'email'
              ? t('emailCode')
              : t('phoneCode')
            : t('submit')}
        </Button>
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
        <Footer
          mode={flow.mode}
          onBack={back}
          onCancel={props.onCancel}
          onOpenTerms={props.onOpenTerms}
          onSwitch={props.onSwitch}
          step={step}
        />
      </View>
    </AuthFrame>
  );
}
