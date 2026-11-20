'use client';

import { ArrowLeft, ArrowRight } from '@gravity-ui/icons';
import {
  Button,
  FieldError,
  Form,
  Input,
  Label,
  Paragraph,
  Spinner,
  TextField,
} from '@heroui/react';
import { attempt, familyControllerProve, familyControllerRequestCode } from '@mela/api-client';
import {
  familyCodeSchema,
  familySessionSchema,
  languageOf,
  phoneSchema,
  type SmsCountry,
} from '@mela/contracts';
import { Announce, Problem } from '@mela/ui';
import dynamic from 'next/dynamic';
import { useLocale, useTranslations } from 'next-intl';
import { useRef, useState } from 'react';

import { browserApi } from '../../lib/browser-api';
import { useProblemText } from '../../lib/use-problem-text';
import { CodeEntry, ResendCode } from '../code-entry';
import { contactShown } from '../lookup-contact';
import { useSmsCountries } from '../sms-countries';

import { saveFamilySession } from './family-session';

/** Loaded only where more than one country can be texted: most families are in Nepal. */
const PhoneCountrySelect = dynamic(
  () => import('../phone-country-select').then(({ PhoneCountrySelect: Select }) => Select),
  { ssr: false, loading: () => <div aria-hidden className="h-[4.25rem] w-full sm:w-52" /> },
);

type Mobile = { phone: string; country: SmsCountry };

export type FamilyGateProps = { onProved: (token: string) => void };

/**
 * How a family gets in (decision 922): their mobile, then the six digits texted to it. There is
 * no account and no password; the proof is kept on this phone for seven days. A deployment that
 * can text nobody says so rather than ask for a number it can't reach.
 */
export function FamilyGate({ onProved }: FamilyGateProps) {
  const t = useTranslations('family.gate');
  const countries = useSmsCountries();
  const [mobile, setMobile] = useState<Mobile | null>(null);

  if (countries.length === 0) {
    return <Paragraph className="text-muted">{t('noSms')}</Paragraph>;
  }

  return (
    <div className="flex flex-col gap-4">
      <Announce message={mobile ? t('saidCode') : ''} />
      {mobile ? (
        <CodeStep
          mobile={mobile}
          onBack={() => {
            setMobile(null);
          }}
          onProved={onProved}
        />
      ) : (
        <PhoneStep countries={countries} onSent={setMobile} />
      )}
    </div>
  );
}

/** Asks for a code, and says what went wrong, or null once one is on its way. */
function useRequestCode() {
  const t = useTranslations('family');
  const language = languageOf(useLocale());
  const problemText = useProblemText();

  return async ({ phone, country }: Mobile): Promise<string | null> => {
    const result = await attempt(
      () =>
        familyControllerRequestCode({
          client: browserApi,
          body: { phone, country, language },
        }),
      t('unreachable'),
    );

    return result.ok ? null : problemText(result);
  };
}

type PhoneStepProps = { countries: readonly SmsCountry[]; onSent: (mobile: Mobile) => void };

function PhoneStep({ countries, onSent }: PhoneStepProps) {
  const t = useTranslations('family.gate');
  const requestCode = useRequestCode();
  const [country, setCountry] = useState<SmsCountry>(
    countries.includes('NP') ? 'NP' : (countries[0] ?? 'NP'),
  );
  const [phone, setPhone] = useState('');
  const [isInvalid, setInvalid] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [isPending, setPending] = useState(false);

  async function send() {
    const parsed = phoneSchema.safeParse(phone);

    setInvalid(!parsed.success);
    setProblem(null);

    if (!parsed.success) {
      return;
    }

    setPending(true);

    const mobile = { phone, country };
    const failed = await requestCode(mobile);

    setPending(false);

    if (failed === null) {
      onSent(mobile);
    } else {
      setProblem(failed);
    }
  }

  return (
    <Form
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        {countries.length > 1 && (
          <PhoneCountrySelect
            countries={countries}
            label={t('country')}
            value={country}
            onChange={setCountry}
          />
        )}
        <TextField
          className="min-w-0 flex-1"
          isInvalid={isInvalid}
          isRequired
          value={phone}
          onChange={(typed) => {
            setPhone(typed);
            setInvalid(false);
          }}
        >
          <Label>{t('phone')}</Label>
          <Input autoComplete="tel-national" inputMode="tel" type="tel" />
          <FieldError>{t('phoneError')}</FieldError>
        </TextField>
      </div>
      {problem && <Problem message={problem} />}
      <Button fullWidth isPending={isPending} size="lg" type="submit">
        {({ isPending: pending }) => (
          <>
            {t('sendCode')}
            {pending ? <Spinner color="current" size="sm" /> : <ArrowRight aria-hidden />}
          </>
        )}
      </Button>
    </Form>
  );
}

type CodeStepProps = { mobile: Mobile; onBack: () => void; onProved: (token: string) => void };

/** Six slots that send the code the moment the last is filled, as Find my tickets' do (868). */
function CodeStep({ mobile, onBack, onProved }: CodeStepProps) {
  const t = useTranslations('family');
  const problemText = useProblemText();
  const requestCode = useRequestCode();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isVerifying, setVerifying] = useState(false);
  // A paste fills the slots and presses Enter in one go, so only the first of the two is sent.
  const isSending = useRef(false);

  async function verify(typed: string) {
    const parsed = familyCodeSchema.safeParse(typed);

    if (!parsed.success) {
      setError(t('gate.codeError'));

      return;
    }

    if (isSending.current) {
      return;
    }

    isSending.current = true;
    setVerifying(true);
    setError(null);

    const result = await attempt(
      () =>
        familyControllerProve({
          client: browserApi,
          body: { ...mobile, code: parsed.data },
        }),
      t('unreachable'),
    );

    isSending.current = false;
    setVerifying(false);

    if (result.ok) {
      const session = familySessionSchema.parse(result.data);

      saveFamilySession(session);
      onProved(session.token);
    } else {
      setCode('');
      setError(problemText(result));
    }
  }

  return (
    <Form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void verify(code);
      }}
    >
      <Paragraph className="text-muted" size="sm">
        {t('gate.codeSent', { phone: contactShown(mobile) })}
      </Paragraph>
      <CodeEntry
        error={error}
        isDisabled={isVerifying}
        isTexted
        label={t('gate.code')}
        value={code}
        onChange={(typed) => {
          setCode(typed);
          setError(null);
        }}
        onComplete={(typed) => void verify(typed)}
      />
      <Button fullWidth isPending={isVerifying} size="lg" type="submit">
        {t('gate.open')}
      </Button>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <Button size="sm" variant="tertiary" onPress={onBack}>
          <ArrowLeft aria-hidden />
          {t('gate.back')}
        </Button>
        <ResendCode onResend={() => requestCode(mobile)} />
      </div>
    </Form>
  );
}
