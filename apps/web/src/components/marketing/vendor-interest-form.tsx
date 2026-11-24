'use client';

import { PaperPlane } from '@gravity-ui/icons';
import { Heading, Paragraph } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, vendorInterestControllerJoin } from '@mela/api-client';
import { createVendorInterestSchema, languageOf, type CreateVendorInterest } from '@mela/contracts';
import { Form, FormTextField, PendingButton, Problem, withFieldMessages } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { browserApi } from '../../lib/browser-api';
import { useProblemText } from '../../lib/use-problem-text';

import {
  AreaField,
  CategoriesField,
  ContactFields,
  TrapField,
  type VendorFormInput,
} from './vendor-interest-fields';

/** The fields whose refusals say something of their own, in either language. */
const FIELD_ERRORS = {
  name: 'name',
  phone: 'phone',
  email: 'email',
  categories: 'categories',
  area: 'area',
  town: 'town',
  link: 'link',
} as const;

const isFieldWithMessage = (field: string): field is keyof typeof FIELD_ERRORS =>
  field in FIELD_ERRORS;

type SentProps = { phone: string };

function Sent({ phone }: SentProps) {
  const t = useTranslations('marketing.vendors.form.sent');

  return (
    <div className="flex flex-col gap-3" role="status">
      <Heading level={3} className="text-2xl font-semibold tracking-tight">
        {t('heading')}
      </Heading>
      <Paragraph className="text-muted">{t('body', { phone })}</Paragraph>
    </div>
  );
}

/** `?from=visit` marks a sign-up the owner took in person (decision 1104). */
function sourceOfPage(): CreateVendorInterest['source'] {
  return new URLSearchParams(window.location.search).get('from') === 'visit' ? 'VISIT' : 'WEB';
}

/**
 * The vendor waitlist's form (decision 1104): who they are, what they offer and where, and a page
 * of their work. Its refusals are this page's own words in both languages, so a Nepali vendor is
 * never shown a UK number as the example.
 */
export function VendorInterestForm() {
  const t = useTranslations('marketing.vendors.form');
  const errors = useTranslations('marketing.vendors.form.errors');
  const language = useLocale();
  const problemText = useProblemText();
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<
    VendorFormInput,
    unknown,
    CreateVendorInterest
  >({
    resolver: withFieldMessages(zodResolver(createVendorInterestSchema), ({ field, type }) => {
      if (type === 'too_big') {
        return errors('tooLong');
      }

      return isFieldWithMessage(field) ? errors(FIELD_ERRORS[field]) : undefined;
    }),
    defaultValues: {
      name: '',
      business: '',
      phone: '',
      email: '',
      categories: [],
      town: '',
      link: '',
      note: '',
      language: languageOf(language),
      website: '',
    },
    mode: 'onTouched',
  });

  async function send(body: CreateVendorInterest) {
    setError(null);

    const result = await attempt(
      () =>
        vendorInterestControllerJoin({
          client: browserApi,
          body: { ...body, source: sourceOfPage() },
        }),
      t('unreachable'),
    );

    if (!result.ok) {
      setError(result.status === 429 ? t('tooMany') : problemText(result));
      return;
    }

    setSentTo(body.phone);
  }

  if (sentTo !== null) {
    return <Sent phone={sentTo} />;
  }

  return (
    <Form
      className="flex flex-col gap-5"
      validationBehavior="aria"
      onSubmit={(event) => void handleSubmit(send)(event)}
    >
      {error && <Problem message={error} />}
      <CategoriesField control={control} />
      <AreaField control={control} />
      <ContactFields control={control} />
      <FormTextField
        control={control}
        description={t('linkHint')}
        inputMode="url"
        isRequired={false}
        label={t('link')}
        name="link"
      />
      <FormTextField
        control={control}
        isRequired={false}
        label={t('note')}
        multiline
        name="note"
        rows={3}
      />
      <TrapField control={control} />
      <PendingButton icon={PaperPlane} isPending={formState.isSubmitting} type="submit">
        {t('send')}
      </PendingButton>
    </Form>
  );
}
