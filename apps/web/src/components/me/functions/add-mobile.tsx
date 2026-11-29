'use client';

import { ArrowLeft, Comment } from '@gravity-ui/icons';
import { Button, Paragraph } from '@heroui/react';
import {
  accountControllerRequestContact,
  accountControllerVerifyContact,
  attempt,
} from '@mela/api-client';
import { languageOf, phoneSchema, type SmsCountry } from '@mela/contracts';
import { Form, PendingButton, Problem } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../../lib/browser-api';
import { CodeEntry } from '../../code-entry';
import { MobileField } from '../ui/mobile-field';
import { Panel } from '../ui/panel';
import { useProblem } from '../use-problem';

type Sent = { country: SmsCountry; phone: string };

type NumberStepProps = { onSent: (sent: Sent) => void };

function NumberStep({ onSent }: NumberStepProps) {
  const t = useTranslations('functions.mobile');
  const sayProblem = useProblem();
  const language = languageOf(useLocale());
  const [country, setCountry] = useState<SmsCountry>('NP');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [isPending, setPending] = useState(false);

  async function send() {
    const typed = phone.replace(/\s/g, '');

    setProblem(null);

    if (!phoneSchema.safeParse(typed).success) {
      setError(t('phoneError'));
      return;
    }

    setPending(true);

    const result = await attempt(() =>
      accountControllerRequestContact({
        client: browserApi,
        body: { phone: typed, country, language },
      }),
    );

    setPending(false);

    if (result.ok) {
      onSent({ country, phone: typed });
    } else {
      setProblem(sayProblem(result));
    }
  }

  return (
    <Form
      className="flex max-w-md flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
    >
      {problem && <Problem message={problem} />}
      <MobileField
        country={country}
        countryLabel={t('country')}
        error={error}
        label={t('phone')}
        value={phone}
        onChange={(typed) => {
          setPhone(typed);
          setError(null);
        }}
        onCountry={setCountry}
      />
      <PendingButton className="self-start" icon={Comment} isPending={isPending} type="submit">
        {t('send')}
      </PendingButton>
    </Form>
  );
}

type CodeStepProps = { sent: Sent; onBack: () => void; onAdded: () => void };

function CodeStep({ sent, onBack, onAdded }: CodeStepProps) {
  const t = useTranslations('functions.mobile');
  const sayProblem = useProblem();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isPending, setPending] = useState(false);

  async function verify(value: string) {
    setPending(true);
    setError(null);

    const result = await attempt(() =>
      accountControllerVerifyContact({ client: browserApi, body: { ...sent, code: value } }),
    );

    if (result.ok) {
      onAdded();
      return;
    }

    setError(sayProblem(result));
    setCode('');
    setPending(false);
  }

  return (
    <div className="flex max-w-md flex-col gap-4">
      <Paragraph className="text-muted">{t('codeLead', { phone: sent.phone })}</Paragraph>
      <CodeEntry
        isTexted
        error={error}
        isDisabled={isPending}
        label={t('code')}
        value={code}
        onChange={setCode}
        onComplete={(value) => void verify(value)}
      />
      <Button className="self-start" size="sm" variant="tertiary" onPress={onBack}>
        <ArrowLeft aria-hidden />
        {t('back')}
      </Button>
    </div>
  );
}

export type AddMobileProps = { onAdded: () => void };

/**
 * A mobile for an account that has none (decision 1125): a family's functions are kept by mobile
 * (decision 1124), so starting one asks for one first, proved by a code as the account's other
 * contacts are (ADR 0012).
 */
export function AddMobile({ onAdded }: AddMobileProps) {
  const t = useTranslations('functions.mobile');
  const [sent, setSent] = useState<Sent | null>(null);

  return (
    <Panel description={t('body')} title={t('title')}>
      {sent === null ? (
        <NumberStep onSent={setSent} />
      ) : (
        <CodeStep
          sent={sent}
          onAdded={onAdded}
          onBack={() => {
            setSent(null);
          }}
        />
      )}
    </Panel>
  );
}
