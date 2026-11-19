'use client';

import { ArrowLeft, ArrowRight, Envelope } from '@gravity-ui/icons';
import { Button, Form, Heading, Paragraph, Spinner } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  attempt,
  buyerDataControllerExportFor,
  buyerDataControllerRequest,
} from '@mela/api-client';
import {
  buyerDataExportSchema,
  languageOf,
  lookupCodeSchema,
  type BuyerDataExport,
  type BuyerDataPurpose,
  type LookupContactInput,
} from '@mela/contracts';
import { FieldsetUntilHydrated, PendingButton, Problem, useFocusOnChange } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { browserApi } from '../lib/browser-api';
import { inLanguage } from '../lib/field-messages';
import { useProblemText } from '../lib/use-problem-text';

import { CodeEntry, ResendCode } from './code-entry';
import {
  LookupContactFields,
  lookupContactFormSchema,
  newContactForm,
  toContactInput,
  type LookupContactForm,
} from './lookup-contact';
import { Choices } from './my-data-choices';
import { CodeSent } from './my-data-code';

const RESOLVER = zodResolver(lookupContactFormSchema);

/** Asks for a code for one half, and says what went wrong, or null once one is on its way. */
function useRequestCode() {
  const t = useTranslations('myData');
  const language = useLocale();
  const problemText = useProblemText();

  return async (contact: LookupContactInput, purpose: BuyerDataPurpose) => {
    const result = await attempt(
      () =>
        buyerDataControllerRequest({
          client: browserApi,
          body: { ...contact, purpose, language: languageOf(language) },
        }),
      t('unreachable'),
    );

    return result.ok ? null : problemText(result);
  };
}

export type ContactStepProps = { onSent: (contact: LookupContactInput) => void };

/** An email or a mobile, which gets the code that opens the page (decision 455). */
function ContactStep({ onSent }: ContactStepProps) {
  const t = useTranslations('myData');
  const language = useLocale();
  const requestCode = useRequestCode();
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState, clearErrors } = useForm<LookupContactForm>({
    resolver: inLanguage(RESOLVER, language, ({ field }) =>
      field === 'phone' ? t('errors.phone') : t('errors.email'),
    ),
    defaultValues: newContactForm(language),
  });
  const isByPhone = useWatch({ control, name: 'kind' }) === 'phone';

  async function send(values: LookupContactForm) {
    setError(null);

    const contact = toContactInput(values);
    const problem = await requestCode(contact, 'access');

    if (problem === null) {
      onSent(contact);
    } else {
      setError(problem);
    }
  }

  return (
    <Form
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(event) => void handleSubmit(send)(event)}
    >
      <FieldsetUntilHydrated>
        <LookupContactFields
          control={control}
          labels={{
            switch: t('how'),
            byEmail: t('byEmail'),
            byPhone: t('byPhone'),
            email: t('email'),
            emailHint: t('emailHint'),
            phone: t('phone'),
            phoneHint: t('phoneHint'),
            country: t('country'),
          }}
          onKindChange={() => {
            clearErrors();
            setError(null);
          }}
        />
        {error && <Problem message={error} />}
        <PendingButton
          icon={Envelope}
          fullWidth
          isPending={formState.isSubmitting}
          size="lg"
          type="submit"
        >
          {isByPhone ? t('sendCodeSms') : t('sendCode')}
        </PendingButton>
      </FieldsetUntilHydrated>
    </Form>
  );
}

export type CodeStepProps = {
  contact: LookupContactInput;
  onOpened: (data: BuyerDataExport) => void;
  onBack: () => void;
};

/**
 * The code, which opens everything held about the contact (decision 869). It is spent on the
 * copy, which is read now and saved only if the buyer asks, so the page can offer both halves
 * without asking twice for the half that can be undone.
 */
function CodeStep({ contact, onOpened, onBack }: CodeStepProps) {
  const t = useTranslations('myData');
  const problemText = useProblemText();
  const requestCode = useRequestCode();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isOpening, setIsOpening] = useState(false);
  const isSending = useRef(false);

  async function open(typed: string) {
    const parsed = lookupCodeSchema.safeParse(typed);

    if (!parsed.success) {
      setError(t('errors.code'));
      return;
    }

    if (isSending.current) {
      return;
    }

    isSending.current = true;
    setIsOpening(true);
    setError(null);

    const result = await attempt(
      () =>
        buyerDataControllerExportFor({
          client: browserApi,
          body: { ...contact, code: parsed.data },
        }),
      t('unreachable'),
    );

    isSending.current = false;
    setIsOpening(false);

    if (result.ok) {
      // Parsed now, so a changed contract fails here rather than in the file.
      onOpened(buyerDataExportSchema.parse(result.data));
    } else {
      // Emptied, so the next code typed or pasted fills the slots from the first (decision 868).
      setCode('');
      setError(problemText(result));
    }
  }

  return (
    <Form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void open(code);
      }}
    >
      <CodeSent contact={contact} />
      <CodeEntry
        error={error}
        isDisabled={isOpening}
        isTexted={'phone' in contact}
        label={t('code')}
        value={code}
        onChange={(typed) => {
          setCode(typed);
          setError(null);
        }}
        onComplete={(typed) => void open(typed)}
      />
      <Button fullWidth isPending={isOpening} size="lg" type="submit">
        {({ isPending }) => (
          <>
            {t('continue')}
            {isPending ? <Spinner color="current" size="sm" /> : <ArrowRight aria-hidden />}
          </>
        )}
      </Button>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <Button size="sm" variant="tertiary" onPress={onBack}>
          <ArrowLeft aria-hidden />
          {t('differentAddress')}
        </Button>
        <ResendCode onResend={() => requestCode(contact, 'access')} />
      </div>
    </Form>
  );
}

/**
 * Both buyer rights from doc 09, self-service: prove the email or mobile once, then choose
 * (spec 4.4). A buyer has no account, so the contact is proved with a code, as finding their
 * tickets is (decision 455); deleting asks for a code of its own (decision 319).
 */
export function MyData() {
  const t = useTranslations('myData');
  const requestCode = useRequestCode();
  const [contact, setContact] = useState<LookupContactInput | null>(null);
  const [data, setData] = useState<BuyerDataExport | null>(null);
  const step = data ? 'choose' : contact ? 'code' : 'contact';
  // The page swaps the whole of itself, so a step change starts the reader at the heading.
  const heading = useFocusOnChange(step);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Heading
          ref={heading}
          level={1}
          className="text-2xl font-semibold tracking-tight outline-none"
          tabIndex={-1}
        >
          {t('heading')}
        </Heading>
        {step === 'contact' && <Paragraph className="text-muted">{t('intro')}</Paragraph>}
      </div>
      {contact === null ? (
        <ContactStep onSent={setContact} />
      ) : data === null ? (
        <CodeStep
          contact={contact}
          onBack={() => {
            setContact(null);
          }}
          onOpened={setData}
        />
      ) : (
        <Choices
          contact={contact}
          data={data}
          requestErasureCode={() => requestCode(contact, 'erasure')}
        />
      )}
    </div>
  );
}
