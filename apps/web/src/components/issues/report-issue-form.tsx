'use client';

import { PaperPlane, TriangleExclamation } from '@gravity-ui/icons';
import { Form, Heading, Paragraph } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, reporterIssuesControllerReport } from '@mela/api-client';
import {
  ITEM_KINDS,
  languageOf,
  reportIssueSchema,
  reportedIssueSchema,
  URGENT_KINDS,
  type ReportIssue,
  type ReportIssueInput,
} from '@mela/contracts';
import { FormTextField, Problem, PendingButton } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';

import { Link } from '../../i18n/navigation';
import { browserApi } from '../../lib/browser-api';
import { inLanguage } from '../../lib/field-messages';
import { useProblemText } from '../../lib/use-problem-text';

import { IssueKindField } from './issue-kind-field';
import { Sent } from './report-sent';

const RESOLVER = zodResolver(reportIssueSchema);

/** The fields whose refusals each have one message, by the field's name. */
const FIELD_ERRORS = {
  kind: 'kind',
  summary: 'summary',
  name: 'name',
  email: 'email',
  phone: 'phone',
} as const;

const isFieldWithMessage = (field: string): field is keyof typeof FIELD_ERRORS =>
  field in FIELD_ERRORS;

export type EmergencyNoteProps = { isProminent: boolean; number: string | null };

/** Always on screen for safety, because the form is no help in an emergency. */
function EmergencyNote({ isProminent, number }: EmergencyNoteProps) {
  const t = useTranslations('issues.report');

  return (
    <div
      className={`flex gap-3 rounded-lg p-4 text-sm ${
        isProminent ? 'bg-danger text-danger-foreground' : 'border border-border bg-surface'
      }`}
      role={isProminent ? 'alert' : undefined}
    >
      <TriangleExclamation aria-hidden className="mt-0.5 size-4 shrink-0" />
      {/* The box owns the colour and the size, and `Paragraph` would otherwise impose its own
          `text-foreground` and `text-base` — which on the danger background fails contrast. */}
      <Paragraph size="sm" className="text-inherit">
        {number === null
          ? t.rich('emergencyNoNumber', { strong: (chunks) => <strong>{chunks}</strong> })
          : t.rich('emergency', { number, strong: (chunks) => <strong>{chunks}</strong> })}
      </Paragraph>
    </div>
  );
}

export type ReportIssueFormProps = {
  slug: string;
  eventName: string;
  organiserName: string;
  orderCode: string | undefined;
  /** The number to ring where the event is, or null where Mela can't be sure of it. */
  emergencyNumber: string | null;
};

export function ReportIssueForm({
  slug,
  eventName,
  organiserName,
  orderCode,
  emergencyNumber,
}: ReportIssueFormProps) {
  const t = useTranslations('issues.report');
  const errors = useTranslations('issues.errors');
  const language = useLocale();
  const problemText = useProblemText();
  const [orderToken, setOrderToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reference, setReference] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<ReportIssueInput, unknown, ReportIssue>({
    resolver: inLanguage(RESOLVER, language, ({ field, type }) => {
      if (type === 'too_big') {
        return errors('tooLong');
      }

      return isFieldWithMessage(field) ? errors(FIELD_ERRORS[field]) : undefined;
    }),
    defaultValues: {
      summary: '',
      details: '',
      item: '',
      location: '',
      when: '',
      name: '',
      email: '',
      phone: '',
      language: languageOf(language),
      website: '',
    },
    mode: 'onTouched',
  });
  // Nothing is chosen until someone picks, though the schema's type says otherwise.
  const kind = useWatch({ control, name: 'kind' }) as ReportIssue['kind'] | undefined;

  // The tickets page passes the order's token in the fragment, which never reaches a server.
  useEffect(() => {
    const token = window.location.hash.slice(1);

    queueMicrotask(() => {
      setOrderToken(token || null);
    });
  }, []);

  async function send(body: ReportIssue) {
    setError(null);

    const isLinked = Boolean(orderCode && orderToken);
    const result = await attempt(
      () =>
        reporterIssuesControllerReport({
          client: browserApi,
          path: { slug },
          body: { ...body, ...(isLinked && { orderCode }) },
          ...(isLinked && { headers: { 'x-order-token': orderToken ?? '' } }),
        }),
      t('unreachable'),
    );

    if (!result.ok) {
      setError(result.status === 429 ? t('tooMany') : problemText(result));
      return;
    }

    setReference(reportedIssueSchema.parse(result.data).reference);
  }

  if (reference) {
    return <Sent reference={reference} slug={slug} />;
  }

  const isItem = kind !== undefined && ITEM_KINDS.includes(kind);
  const isUrgent = kind !== undefined && URGENT_KINDS.includes(kind);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-3">
        <Link
          className="self-start text-sm text-muted underline-offset-4 hover:underline"
          href={`/e/${slug}`}
        >
          {eventName}
        </Link>
        <Heading level={1} className="text-2xl leading-tight sm:text-3xl">
          {t('heading')}
        </Heading>
        <Paragraph className="text-muted">{t('lead', { organiser: organiserName })}</Paragraph>
      </header>

      <EmergencyNote isProminent={isUrgent} number={emergencyNumber} />

      {orderCode && orderToken && (
        <Paragraph size="sm" className="rounded-lg border border-border bg-surface p-3">
          {t.rich('withOrder', {
            code: orderCode,
            mono: (chunks) => <span className="font-mono">{chunks}</span>,
          })}
        </Paragraph>
      )}

      <Form
        className="flex flex-col gap-5"
        validationBehavior="aria"
        onSubmit={(event) => void handleSubmit(send)(event)}
      >
        {error && <Problem message={error} />}

        <IssueKindField control={control} kind={kind} />

        <FormTextField
          autoComplete="off"
          isRequired
          control={control}
          description={t('summaryHint')}
          label={t('summary')}
          name="summary"
        />
        {isItem && (
          <FormTextField
            autoComplete="off"
            isRequired={false}
            control={control}
            description={t('itemHint')}
            label={kind === 'FOUND_ITEM' ? t('itemFound') : t('itemLost')}
            name="item"
          />
        )}
        <FormTextField
          autoComplete="off"
          isRequired={false}
          control={control}
          label={t('where')}
          description={t('whereHint')}
          name="location"
        />
        <FormTextField
          autoComplete="off"
          isRequired={false}
          control={control}
          label={t('when')}
          description={t('whenHint')}
          name="when"
        />
        <FormTextField
          isRequired={false}
          multiline
          rows={4}
          control={control}
          description={t('detailsHint')}
          label={t('details')}
          name="details"
        />

        <fieldset className="flex flex-col gap-4 border-t border-separator pt-5">
          <legend className="pb-2 font-medium">{t('contact')}</legend>
          <FormTextField
            isRequired
            autoComplete="name"
            control={control}
            label={t('name')}
            name="name"
          />
          <FormTextField
            isRequired
            autoComplete="email"
            control={control}
            description={t('emailHint')}
            label={t('email')}
            name="email"
            type="email"
          />
          <FormTextField
            isRequired={false}
            autoComplete="tel"
            control={control}
            description={t('phoneHint')}
            label={t('phone')}
            name="phone"
            type="tel"
          />
        </fieldset>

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

        <Paragraph size="sm" className="text-muted">
          {t('privacy', { organiser: organiserName })}
        </Paragraph>

        <PendingButton
          icon={PaperPlane}
          className="self-start"
          isPending={formState.isSubmitting}
          size="lg"
          type="submit"
        >
          {t('submit')}
        </PendingButton>
      </Form>
    </div>
  );
}
