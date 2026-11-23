'use client';

import { Button, Heading, Paragraph } from '@heroui/react';
import type { LookupContactInput } from '@mela/contracts';
import { Announce, useFocusOnChange } from '@mela/ui';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Link, useRouter } from '../../i18n/navigation';
import { returnPath } from '../../lib/buyer-auth';

import { CodeStep, ContactStep, PasswordStep, TwoStepStep } from './sign-in-steps';

type Step = 'contact' | 'code' | 'password' | 'twoStep';

/** Each step's heading, its lead (the code step words its own), and what it says out loud. */
const WORDS = {
  contact: { title: 'title', lead: 'lead', said: null },
  code: { title: 'codeTitle', lead: null, said: 'saidCode' },
  password: { title: 'title', lead: 'lead', said: null },
  twoStep: { title: 'twoStepTitle', lead: 'twoStepLead', said: 'saidTwoStep' },
} as const satisfies Record<Step, { title: string; lead: string | null; said: string | null }>;

const LINK = 'font-medium text-foreground underline underline-offset-2';

type OtherWaysProps = { isByCode: boolean; onSwitch: () => void };

/** The other way in, and the terms signing in agrees to, under the first two steps. */
function OtherWays({ isByCode, onSwitch }: OtherWaysProps) {
  const t = useTranslations('account.signIn');

  return (
    <div className="flex flex-col gap-4 border-t border-separator pt-4">
      <Button className="self-start" size="sm" variant="tertiary" onPress={onSwitch}>
        {isByCode ? t('withPassword') : t('withCode')}
      </Button>
      {isByCode && <Paragraph size="sm">{t('newHere')}</Paragraph>}
      <Paragraph className="text-muted" size="sm">
        {t.rich('terms', {
          terms: (chunks) => (
            <Link className={LINK} href="/terms">
              {chunks}
            </Link>
          ),
          privacy: (chunks) => (
            <Link className={LINK} href="/privacy">
              {chunks}
            </Link>
          ),
        })}
      </Paragraph>
    </div>
  );
}

/**
 * Signing in to the storefront (decision 1046), the ways Mela offers (ADR 0012): a code by email
 * or by text, which makes the account the first time, or a password with two-step after it. Signed
 * in, the buyer goes back to the page that asked, else to their account.
 */
export function SignIn() {
  const t = useTranslations('account.signIn');
  const router = useRouter();
  const next = returnPath(useSearchParams().get('next'));
  const [step, setStep] = useState<Step>('contact');
  const [contact, setContact] = useState<LookupContactInput | null>(null);
  const heading = useFocusOnChange(step);
  const words = WORDS[step];
  const signedIn = () => {
    router.replace(next);
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-6">
      <Announce message={words.said === null ? '' : t(words.said)} />
      <div className="flex flex-col gap-1">
        {/* Focused for a screen reader as the step changes; a heading needs no ring of its own. */}
        <Heading ref={heading} className="text-2xl font-bold outline-none" level={1} tabIndex={-1}>
          {t(words.title)}
        </Heading>
        {words.lead !== null && <Paragraph className="text-muted">{t(words.lead)}</Paragraph>}
      </div>
      {step === 'contact' && (
        <ContactStep
          onSent={(sent) => {
            setContact(sent);
            setStep('code');
          }}
        />
      )}
      {step === 'code' && contact !== null && (
        <CodeStep
          contact={contact}
          onBack={() => {
            setStep('contact');
          }}
          onSignedIn={signedIn}
        />
      )}
      {step === 'password' && (
        <PasswordStep
          onSignedIn={signedIn}
          onTwoStep={() => {
            setStep('twoStep');
          }}
        />
      )}
      {step === 'twoStep' && <TwoStepStep onSignedIn={signedIn} />}
      {(step === 'contact' || step === 'password') && (
        <OtherWays
          isByCode={step === 'contact'}
          onSwitch={() => {
            setStep(step === 'contact' ? 'password' : 'contact');
          }}
        />
      )}
    </div>
  );
}
