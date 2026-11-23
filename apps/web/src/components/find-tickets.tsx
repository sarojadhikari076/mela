'use client';

import { ArrowLeft } from '@gravity-ui/icons';
import { Button, Heading, Paragraph } from '@heroui/react';
import {
  attempt,
  ticketLookupsControllerRequest,
  ticketLookupsControllerVerify,
} from '@mela/api-client';
import {
  languageOf,
  lookupCodeSchema,
  type LookupContactInput,
  type TicketLookupResult,
  ticketLookupResultSchema,
} from '@mela/contracts';
import { Announce, EmptyState, useBrowserValue, useFocusOnChange } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { Link } from '../i18n/navigation';
import { browserApi } from '../lib/browser-api';
import { hasSignedInHint } from '../lib/buyer-auth';
import { useProblemText } from '../lib/use-problem-text';

import { CodeForm, ContactForm } from './contact-code';
import { Orders } from './found-orders';
import { contactShown } from './lookup-contact';
import { useSmsCountries } from './sms-countries';

/** Asks for a code for the contact, and says what went wrong, or null once one is on its way. */
function useRequestCode() {
  const t = useTranslations('tickets.find');
  const language = useLocale();
  const problemText = useProblemText();

  return async (contact: LookupContactInput): Promise<string | null> => {
    const result = await attempt(
      () =>
        ticketLookupsControllerRequest({
          client: browserApi,
          body: { ...contact, language: languageOf(language) },
        }),
      t('unreachable'),
    );

    return result.ok ? null : problemText(result);
  };
}

export type ContactStepProps = { onSent: (contact: LookupContactInput) => void };

/** An email or a mobile, which gets the code (decision 455). */
function ContactStep({ onSent }: ContactStepProps) {
  const t = useTranslations('tickets.find');
  const requestCode = useRequestCode();

  return (
    <ContactForm
      labels={{
        switch: t('how'),
        byEmail: t('byEmail'),
        byPhone: t('byPhone'),
        email: t('email'),
        phone: t('phone'),
        phoneHint: t('phoneHint'),
        country: t('country'),
        emailError: t('emailError'),
        phoneError: t('phoneError'),
        sendEmail: t('sendCode'),
        sendPhone: t('sendCodeSms'),
      }}
      requestCode={requestCode}
      onSent={onSent}
    />
  );
}

export type CodeStepProps = {
  contact: LookupContactInput;
  onFound: (result: TicketLookupResult) => void;
  onBack: () => void;
};

/** The code, which opens every order placed with the contact (decision 868's six slots). */
function CodeStep({ contact, onFound, onBack }: CodeStepProps) {
  const t = useTranslations('tickets.find');
  const problemText = useProblemText();
  const requestCode = useRequestCode();
  const byPhone = 'phone' in contact;

  return (
    <CodeForm
      contact={contact}
      isTexted={byPhone}
      labels={{
        // Said out loud by the one live region in `FindTickets`, which outlives this step.
        lead: byPhone
          ? t('codeSentSms', { phone: contactShown(contact) })
          : t('codeSent', { email: contactShown(contact) }),
        code: t('code'),
        submit: t('showTickets'),
        backEmail: t('backEmail'),
        backPhone: t('backPhone'),
      }}
      requestCode={requestCode}
      verify={async (typed) => {
        const parsed = lookupCodeSchema.safeParse(typed);

        if (!parsed.success) {
          return t('codeError');
        }

        const result = await attempt(
          () =>
            ticketLookupsControllerVerify({
              client: browserApi,
              body: { ...contact, code: parsed.data },
            }),
          t('unreachable'),
        );

        if (!result.ok) {
          return problemText(result);
        }

        onFound(ticketLookupResultSchema.parse(result.data));

        return null;
      }}
      onBack={onBack}
    />
  );
}

const signedIn = () => hasSignedInHint(document.cookie);

/**
 * Signed out, a way to keep what the code opened: an account reaches these orders through the
 * same email or mobile (decision 1033), so they're there next time with no code (decision 1047).
 */
function KeepThem() {
  const t = useTranslations('tickets.find');
  const isSignedIn = useBrowserValue(signedIn, true);

  if (isSignedIn) {
    return null;
  }

  return (
    <Paragraph className="text-muted" size="sm">
      {t.rich('keepThem', {
        link: (chunks) => (
          <Link
            className="font-medium text-foreground underline underline-offset-2"
            href="/sign-in?next=/account"
          >
            {chunks}
          </Link>
        ),
      })}
    </Paragraph>
  );
}

export type NoneFoundProps = { byPhone: boolean; onAgain: () => void };

/** A code that opened nothing: what to check, and the way back to try another. */
function NoneFound({ byPhone, onAgain }: NoneFoundProps) {
  const t = useTranslations('tickets.find');

  return (
    <EmptyState
      action={
        <Button variant="secondary" onPress={onAgain}>
          <ArrowLeft aria-hidden />
          {t('tryAnother')}
        </Button>
      }
      size="lg"
      title={byPhone ? t('noneTitlePhone') : t('noneTitle')}
    >
      {byPhone ? t('noneBodyPhone') : t('noneBody')}
    </EmptyState>
  );
}

type Step = 'contact' | 'code' | 'orders' | 'none';

/** What each step just did, which the heading above it doesn't say, by its message's key. */
const SAID = {
  contact: null,
  code: 'saidCode',
  orders: 'saidOrders',
  none: 'saidNone',
} as const satisfies Record<Step, string | null>;

/** What the step just did, said out loud, or nothing at the first step. */
function saidAt(step: Step, t: (key: NonNullable<(typeof SAID)[Step]>) => string): string {
  const key = SAID[step];

  return key === null ? '' : t(key);
}

/** Nothing is kept: a reload starts again, and the links only live on this page. */
export function FindTickets() {
  const t = useTranslations('tickets.find');
  const canText = useSmsCountries().length > 0;
  const [contact, setContact] = useState<LookupContactInput | null>(null);
  const [result, setResult] = useState<TicketLookupResult | null>(null);
  const hasOrders = result !== null && result.orders.length > 0;
  const step: Step = result ? (hasOrders ? 'orders' : 'none') : contact ? 'code' : 'contact';
  // The page swaps the whole of itself, so a step change starts the reader at the new heading.
  const heading = useFocusOnChange(step);

  return (
    <div className="flex flex-col gap-6">
      {/* Outside the steps, so it is already on the page when the words it carries arrive. */}
      <Announce message={saidAt(step, t)} />
      <div className="flex flex-col gap-1">
        <Heading ref={heading} level={1} className="text-2xl font-bold" tabIndex={-1}>
          {hasOrders ? t('yourOrders') : t('title')}
        </Heading>
        {step === 'contact' && (
          <Paragraph className="text-muted">{canText ? t('introSms') : t('intro')}</Paragraph>
        )}
      </div>
      {result ? (
        hasOrders ? (
          <div className="flex flex-col gap-4">
            <Orders orders={result.orders} />
            <KeepThem />
          </div>
        ) : (
          <NoneFound
            byPhone={contact !== null && 'phone' in contact}
            onAgain={() => {
              setResult(null);
              setContact(null);
            }}
          />
        )
      ) : contact ? (
        <CodeStep
          contact={contact}
          onBack={() => {
            setContact(null);
          }}
          onFound={setResult}
        />
      ) : (
        <ContactStep onSent={setContact} />
      )}
    </div>
  );
}
