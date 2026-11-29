'use client';

import { Spinner } from '@heroui/react';
import { signInLinkOf, type SignInLink } from '@mela/contracts';
import { useBrowserValue, useFocusOnChange } from '@mela/ui';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { signInWithLink, type CodeContact, type SignedIn } from '../../lib/browser/code-sign-in';
import { clearSignInLink, takeSignInLink } from '../../lib/browser/fragment-token';
import { useAuthCalls } from '../../lib/browser/use-auth-calls';

import { AuthHeader } from './auth-header';
import { CodeStep, ContactStep } from './code-steps';
import { NameStep } from './name-step';

export type SignInFormProps = {
  heading: string;
  lead?: ReactNode;
  next?: Route;
  /** Signing in another account beside the one already signed in (decision 615). */
  adding?: boolean;
  /** An address to start from, such as the one a team invitation was sent to. */
  email?: string;
  /** Notices and Google and Apple, above the form, while it asks where to send the code. */
  before?: ReactNode;
  /** The terms line and the way to the other page, under it at the same time. */
  after?: ReactNode;
};

type Step =
  | { kind: 'contact'; start: CodeContact | null; problem: string | null }
  | { kind: 'code'; contact: CodeContact }
  | { kind: 'signing-in' }
  | { kind: 'name' };

/** Onward once signed in: the next page, or a full load for a second account's session. */
function useCarryOn(next: Route, adding: boolean) {
  const router = useRouter();

  return () => {
    if (adding) {
      // Everything drawn so far, and every cached answer, was the other account's.
      window.location.assign(next);
    } else {
      router.replace(next);
      router.refresh();
    }
  };
}

type LinkDone = (link: SignInLink, signedIn: SignedIn | null) => void;

/**
 * The emailed link this page was opened with (`#email=…&code=…`, ADR 0015), signed in with at
 * once, so the button in the email signs in at a press. The fragment never reaches a server, and
 * leaves the address bar before anything is drawn from it.
 */
function useSignInLink(onDone: LinkDone): SignInLink | null {
  const fragment = useBrowserValue(takeSignInLink, null);
  const link = useMemo(() => (fragment ? signInLinkOf(fragment) : null), [fragment]);
  // React runs an effect twice in development, and a code signs in once.
  const started = useRef(false);

  useEffect(() => {
    if (!link || started.current) {
      return;
    }

    started.current = true;
    void signInWithLink(link)
      .catch(() => null)
      .then((signedIn) => {
        clearSignInLink();
        onDone(link, signedIn);
      });
  }, [link, onDone]);

  return link;
}

/**
 * Signing in, or up, the one way Mela has (ADR 0015): Google or Apple above, or a code to an
 * address or a mobile, then the six digits, then a name if the account has none. The same on the
 * sign-in, sign-up and add-account pages; only their words differ.
 */
export function SignInForm({
  heading,
  lead,
  next = '/',
  adding = false,
  email,
  before,
  after,
}: SignInFormProps) {
  const t = useTranslations('auth');
  const { messages } = useAuthCalls();
  const carryOn = useCarryOn(next, adding);
  const [step, setStep] = useState<Step>({
    kind: 'contact',
    start: email ? { kind: 'email', email } : null,
    problem: null,
  });

  // A nameless account was made by this code: it says who it is once, then carries on.
  const signedIn = ({ name }: SignedIn) => {
    setStep({ kind: name.trim() === '' ? 'name' : 'signing-in' });

    if (name.trim() !== '') {
      carryOn();
    }
  };

  const link = useSignInLink((from, answer) => {
    if (answer && !answer.error) {
      signedIn(answer);
      return;
    }

    setStep({
      kind: 'contact',
      start: { kind: 'email', email: from.email },
      problem: !answer
        ? messages.unreachable
        : answer.error?.status === 429
          ? messages.tooManyAttempts
          : t('code.linkFailed'),
    });
  });
  // Until the link has been tried, the page says it is signing in rather than asking.
  const shown: Step =
    link && step.kind === 'contact' && step.problem === null ? { kind: 'signing-in' } : step;
  const headingRef = useFocusOnChange(shown.kind);

  if (shown.kind === 'signing-in') {
    return (
      <>
        <AuthHeader heading={t('code.signingIn')} headingRef={headingRef} />
        <Spinner aria-label={t('code.signingIn')} className="self-center" />
      </>
    );
  }

  if (shown.kind === 'name') {
    return (
      <>
        <AuthHeader heading={t('name.heading')} headingRef={headingRef} lead={t('name.lead')} />
        <NameStep onSaved={carryOn} />
      </>
    );
  }

  if (shown.kind === 'code') {
    const { contact } = shown;

    return (
      <>
        {/* No focus moved to it: the code's first box takes focus as it appears. */}
        <AuthHeader
          heading={t('code.codeHeading')}
          lead={
            contact.kind === 'phone'
              ? t('code.codeLeadPhone', { phone: contact.phone })
              : t('code.codeLeadEmail', { email: contact.email })
          }
        />
        <CodeStep
          contact={contact}
          onBack={() => {
            setStep({ kind: 'contact', start: contact, problem: null });
          }}
          onSignedIn={signedIn}
        />
      </>
    );
  }

  return (
    <>
      <AuthHeader heading={heading} headingRef={headingRef} lead={lead} />
      {before}
      <ContactStep
        // A new problem, such as a link that had run out, starts the step afresh to show it.
        key={shown.problem ?? ''}
        problem={shown.problem}
        start={shown.start}
        onSent={(contact) => {
          setStep({ kind: 'code', contact });
        }}
      />
      {after}
    </>
  );
}
