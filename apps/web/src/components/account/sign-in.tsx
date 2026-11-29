'use client';

import { Paragraph, Spinner } from '@heroui/react';
import { signInLinkOf, type LookupContactInput } from '@mela/contracts';
import { Announce, Problem, PageTitle, useFocusOnChange } from '@mela/ui';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useRef, useState } from 'react';

import { Link, useRouter } from '../../i18n/navigation';
import { returnPath, signInWithCode } from '../../lib/buyer-auth';

import { CodeStep, ContactStep, TwoStepStep } from './sign-in-steps';
import { useAuthAttempt } from './use-auth-messages';

type Step = 'link' | 'contact' | 'code' | 'twoStep';

/** Each step's heading, its lead (the code step words its own), and what it says out loud. */
const WORDS = {
  link: { title: 'linkTitle', lead: null, said: 'saidLink' },
  contact: { title: 'title', lead: 'lead', said: null },
  code: { title: 'codeTitle', lead: null, said: 'saidCode' },
  twoStep: { title: 'twoStepTitle', lead: 'twoStepLead', said: 'saidTwoStep' },
} as const satisfies Record<Step, { title: string; lead: string | null; said: string | null }>;

const LINK = 'font-medium text-foreground underline underline-offset-2';

/** The terms signing in agrees to, under the first step. */
function Terms() {
  const t = useTranslations('account.signIn');

  return (
    <div className="flex flex-col gap-4 border-t border-separator pt-4">
      <Paragraph size="sm">{t('newHere')}</Paragraph>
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

type LinkSignIn = { step: Step; problem: string | null };

/**
 * The emailed code's button (ADR 0015) lands here with the address and the code in the fragment,
 * which never reaches a server, and signs in at once. The fragment is cleared first, so the code
 * stays out of the history and out of a shared screen. A link that has run out says so over the
 * ordinary first step.
 */
function useSignInLink(onSignedIn: () => void): [LinkSignIn, (next: LinkSignIn) => void] {
  const attempt = useAuthAttempt();
  // Read once, as the page first draws in the browser: the server never sees the fragment.
  const [link] = useState(() =>
    typeof window === 'undefined' ? null : signInLinkOf(window.location.hash),
  );
  const [state, setState] = useState<LinkSignIn>({
    step: link === null ? 'contact' : 'link',
    problem: null,
  });
  const signedIn = useEffectEvent(onSignedIn);
  // React runs an effect twice in development, and a code signs in once.
  const started = useRef(false);

  useEffect(() => {
    if (link === null || started.current) {
      return;
    }

    started.current = true;
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    void attempt(() => signInWithCode({ email: link.email }, link.code)).then(
      ({ problem, answer }) => {
        if (problem !== null) {
          setState({ step: 'contact', problem });
        } else if (answer?.needsTwoStep === true) {
          setState({ step: 'twoStep', problem: null });
        } else {
          signedIn();
        }
      },
    );
  }, [attempt, link]);

  return [state, setState];
}

/**
 * Signing in to the storefront (decision 1046, ADR 0015): one way for everyone, a code by email
 * or by text, which makes the account the first time, or the emailed link, which signs in at a
 * press. No passwords. Signed in, the person goes back to the page that asked, else to `/me`.
 */
export function SignIn() {
  const t = useTranslations('account.signIn');
  const router = useRouter();
  const next = returnPath(useSearchParams().get('next'));
  const [contact, setContact] = useState<LookupContactInput | null>(null);
  const signedIn = () => {
    router.replace(next);
    router.refresh();
  };
  const [{ step, problem }, setStep] = useSignInLink(signedIn);
  const heading = useFocusOnChange(step);
  const words = WORDS[step];
  const go = (to: Step) => {
    setStep({ step: to, problem: null });
  };

  return (
    <div className="flex flex-col gap-6">
      <Announce message={words.said === null ? '' : t(words.said)} />
      <div className="flex flex-col gap-1">
        {/* Focused for a screen reader as the step changes; a heading needs no ring of its own. */}
        <PageTitle className="outline-none" density="public" ref={heading} tabIndex={-1}>
          {t(words.title)}
        </PageTitle>
        {words.lead !== null && <Paragraph className="text-muted">{t(words.lead)}</Paragraph>}
      </div>
      {problem && <Problem message={problem} />}
      {step === 'link' && (
        <Paragraph className="flex items-center gap-2 text-muted">
          <Spinner color="current" size="sm" />
          {t('linkLead')}
        </Paragraph>
      )}
      {step === 'contact' && (
        <ContactStep
          onSent={(sent) => {
            setContact(sent);
            go('code');
          }}
        />
      )}
      {step === 'code' && contact !== null && (
        <CodeStep
          contact={contact}
          onBack={() => {
            go('contact');
          }}
          onSignedIn={signedIn}
          onTwoStep={() => {
            go('twoStep');
          }}
        />
      )}
      {step === 'twoStep' && <TwoStepStep onSignedIn={signedIn} />}
      {step === 'contact' && <Terms />}
    </div>
  );
}
