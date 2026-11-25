'use client';

import { ArrowLeft, Comment } from '@gravity-ui/icons';
import { Button, Paragraph } from '@heroui/react';
import {
  accountControllerRequestContact,
  accountControllerVerifyContact,
  attempt,
} from '@mela/api-client';
import { languageOf, phoneSchema, type SmsCountry } from '@mela/contracts';
import { Form, FormTextField, PendingButton, Problem } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { CodeInput } from '../../shared/forms/code-input';
import { FormSelectField } from '../../shared/forms/form-select-field';
import { useSmsCountryOptions } from '../../shared/forms/sms-countries';
import { Panel } from '../../shared/panel';

type MobileValues = { country: SmsCountry; phone: string };

type Sent = { country: SmsCountry; phone: string };

type NumberStepProps = { onSent: (sent: Sent) => void };

function NumberStep({ onSent }: NumberStepProps) {
  const t = useTranslations('functions.mine.mobile');
  const sayProblem = useProblem();
  const language = languageOf(useLocale());
  const countries = useSmsCountryOptions();
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, setError, formState } = useForm<MobileValues>({
    defaultValues: { country: 'NP', phone: '' },
  });

  async function send({ country, phone: typed }: MobileValues) {
    const phone = typed.replace(/\s/g, '');

    setProblem(null);

    if (!phoneSchema.safeParse(phone).success) {
      setError('phone', { message: t('phoneError') });
      return;
    }

    const result = await attempt(() =>
      accountControllerRequestContact({ client: browserApi, body: { phone, country, language } }),
    );

    if (!result.ok) {
      setProblem(sayProblem(result));
      return;
    }

    onSent({ country, phone });
  }

  return (
    <Form
      method="post"
      className="flex max-w-md flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(event) => void handleSubmit(send)(event)}
    >
      {problem && <Problem message={problem} />}
      <FormSelectField control={control} label={t('country')} name="country" options={countries} />
      <FormTextField
        autoComplete="tel-national"
        control={control}
        inputMode="tel"
        label={t('phone')}
        name="phone"
        type="tel"
      />
      <PendingButton
        className="self-start"
        icon={Comment}
        isPending={formState.isSubmitting}
        type="submit"
      >
        {t('send')}
      </PendingButton>
    </Form>
  );
}

type CodeStepProps = { sent: Sent; onBack: () => void };

function CodeStep({ sent, onBack }: CodeStepProps) {
  const t = useTranslations('functions.mine.mobile');
  const sayProblem = useProblem();
  const router = useRouter();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  async function verify(value: string) {
    setIsPending(true);
    setError(null);

    const result = await attempt(() =>
      accountControllerVerifyContact({ client: browserApi, body: { ...sent, code: value } }),
    );

    if (result.ok) {
      // The page reads the account's mobiles again, and shows the function's form.
      router.refresh();
      return;
    }

    setError(sayProblem(result));
    setCode('');
    setIsPending(false);
  }

  return (
    <div className="flex max-w-md flex-col gap-4">
      <Paragraph className="text-muted">{t('codeLead', { phone: sent.phone })}</Paragraph>
      <CodeInput
        error={error}
        isDisabled={isPending}
        label={t('code')}
        value={code}
        onChange={setCode}
        onComplete={(value) => void verify(value)}
      />
      {error && <Problem message={error} />}
      <Button className="self-start" size="sm" variant="tertiary" onPress={onBack}>
        <ArrowLeft aria-hidden />
        {t('back')}
      </Button>
    </div>
  );
}

/**
 * A mobile for an account that has none (decision 1125): a family's functions are keyed by mobile
 * (decision 1124), so starting one asks for one first, proved by a code as the account's other
 * contacts are (ADR 0012).
 */
export function AddMobile() {
  const t = useTranslations('functions.mine.mobile');
  const [sent, setSent] = useState<Sent | null>(null);

  return (
    <Panel className="max-w-3xl" description={t('body')} title={t('title')}>
      {sent === null ? (
        <NumberStep onSent={setSent} />
      ) : (
        <CodeStep
          sent={sent}
          onBack={() => {
            setSent(null);
          }}
        />
      )}
    </Panel>
  );
}
