'use client';

import { PaperPlane } from '@gravity-ui/icons';
import { Form, Heading, Paragraph } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, complaintsControllerSubmit } from '@mela/api-client';
import {
  complaintReceiptSchema,
  createComplaintSchema,
  languageOf,
  type ComplaintReceipt,
  type CreateComplaint,
} from '@mela/contracts';
import { formatEventDay, HOME_TIME_ZONE, NEPAL_TIME_ZONE } from '@mela/i18n';
import { FormTextField, PendingButton, Problem } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Controller, useForm, type Control } from 'react-hook-form';

import { browserApi } from '../../lib/browser-api';
import { inLanguage } from '../../lib/field-messages';
import { useProblemText } from '../../lib/use-problem-text';

import { ComplaintCategoryField, type ComplaintFormInput } from './complaint-category-field';

const RESOLVER = zodResolver(createComplaintSchema);

/** The fields whose refusals each have a message of their own on a Nepali page. */
const FIELD_ERRORS = {
  name: 'name',
  email: 'email',
  phone: 'phone',
  orderCode: 'orderCode',
  category: 'category',
  message: 'message',
} as const;

const isFieldWithMessage = (field: string): field is keyof typeof FIELD_ERRORS =>
  field in FIELD_ERRORS;

type ComplaintFieldsProps = { control: Control<ComplaintFormInput, unknown, CreateComplaint> };

/** What it is about, what happened, the order it concerns and how to answer. */
function ComplaintFields({ control }: ComplaintFieldsProps) {
  const t = useTranslations('complaints');

  return (
    <>
      <ComplaintCategoryField control={control} />
      <FormTextField
        control={control}
        isRequired
        label={t('message')}
        multiline
        name="message"
        rows={5}
      />
      <FormTextField
        autoComplete="off"
        control={control}
        description={t('orderCodeHint')}
        isRequired={false}
        label={t('orderCode')}
        name="orderCode"
      />
      <FormTextField
        autoComplete="name"
        control={control}
        isRequired
        label={t('name')}
        name="name"
      />
      <FormTextField
        autoComplete="email"
        control={control}
        description={t('emailHint')}
        isRequired
        label={t('email')}
        name="email"
        type="email"
      />
      <FormTextField
        autoComplete="tel"
        control={control}
        isRequired={false}
        label={t('phone')}
        name="phone"
        type="tel"
      />
    </>
  );
}

type SentProps = { receipt: ComplaintReceipt };

function Sent({ receipt }: SentProps) {
  const t = useTranslations('complaints');
  const language = languageOf(useLocale());
  const date = formatEventDay(receipt.dueAt, {
    timeZone: language === 'ne' ? NEPAL_TIME_ZONE : HOME_TIME_ZONE,
    language,
  });

  return (
    <div className="flex flex-col gap-3" role="status">
      <Heading level={1} className="text-2xl leading-tight sm:text-3xl">
        {t('sent.heading')}
      </Heading>
      <Paragraph>
        {t.rich('sent.body', {
          reference: receipt.reference,
          date,
          mono: (chunks) => <span className="font-mono font-semibold">{chunks}</span>,
        })}
      </Paragraph>
      <Paragraph className="text-muted">{t('sent.email')}</Paragraph>
    </div>
  );
}

/**
 * A buyer's complaint to Mela (decision 501), as Nepal's E-commerce Act asks every seller to take.
 * Answered by email within 15 days; this page says by when, in the buyer's calendar.
 */
export function ComplaintForm() {
  const t = useTranslations('complaints');
  const errors = useTranslations('complaints.errors');
  const language = useLocale();
  const problemText = useProblemText();
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ComplaintReceipt | null>(null);
  const { control, handleSubmit, formState } = useForm<
    ComplaintFormInput,
    unknown,
    CreateComplaint
  >({
    resolver: inLanguage(RESOLVER, language, ({ field, type }) => {
      if (type === 'too_big') {
        return errors('tooLong');
      }

      return isFieldWithMessage(field) ? errors(FIELD_ERRORS[field]) : undefined;
    }),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      orderCode: '',
      message: '',
      language: languageOf(language),
      website: '',
    },
    mode: 'onTouched',
  });

  async function send(body: CreateComplaint) {
    setError(null);

    const result = await attempt(
      () => complaintsControllerSubmit({ client: browserApi, body }),
      t('unreachable'),
    );

    if (!result.ok) {
      setError(result.status === 429 ? t('tooMany') : problemText(result));
      return;
    }

    setReceipt(complaintReceiptSchema.parse(result.data));
  }

  if (receipt) {
    return <Sent receipt={receipt} />;
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-3">
        <Heading level={1} className="text-2xl leading-tight sm:text-3xl">
          {t('heading')}
        </Heading>
        <Paragraph className="text-muted">{t('lead')}</Paragraph>
      </header>
      <Form
        className="flex flex-col gap-5"
        validationBehavior="aria"
        onSubmit={(event) => void handleSubmit(send)(event)}
      >
        {error && <Problem message={error} />}
        <ComplaintFields control={control} />
        {/* Hidden from people and screen readers. Bots fill every field. Decision 265. */}
        <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
          <Controller
            control={control}
            name="website"
            render={({ field }) => (
              <label>
                Website
                <input
                  autoComplete="off"
                  tabIndex={-1}
                  value={field.value ?? ''}
                  onChange={field.onChange}
                />
              </label>
            )}
          />
        </div>
        <PendingButton icon={PaperPlane} isPending={formState.isSubmitting} type="submit">
          {t('send')}
        </PendingButton>
      </Form>
    </div>
  );
}
