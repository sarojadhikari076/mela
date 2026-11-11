'use client';

import { CircleExclamation, PaperPlane } from '@gravity-ui/icons';
import { Button, Chip, Form, Heading, Paragraph, Skeleton } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, reporterIssuesControllerReply } from '@mela/api-client';
import {
  languageOf,
  reporterIssueSchema,
  reporterMessageInputSchema,
  type ReporterIssue,
  type ReporterMessageInput,
} from '@mela/contracts';
import { HOME_TIME_ZONE, formatDateTimeIn } from '@mela/i18n';
import { EmptyState, FormTextField, Problem, PendingButton } from '@mela/ui';
import { useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { Link } from '../../i18n/navigation';
import { browserApi } from '../../lib/browser-api';
import { inLanguage } from '../../lib/field-messages';
import { useProblemText } from '../../lib/use-problem-text';

import { useReporterIssue } from './use-reporter-issue';

/** UK-first (doc 00). Reporters have no saved timezone, and the event's isn't sent to them. */
const STATUS_COLORS: Record<ReporterIssue['status'], 'default' | 'warning' | 'success'> = {
  OPEN: 'warning',
  IN_PROGRESS: 'warning',
  RESOLVED: 'success',
  CLOSED: 'default',
};

const RESOLVER = zodResolver(reporterMessageInputSchema);

export type ReplyProps = {
  reference: string;
  token: string;
  onSent: (issue: ReporterIssue) => void;
};

function Reply({ reference, token, onSent }: ReplyProps) {
  const t = useTranslations('issues');
  const language = useLocale();
  const problemText = useProblemText();
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState, reset } = useForm<ReporterMessageInput>({
    resolver: inLanguage(RESOLVER, language, ({ type }) =>
      type === 'too_big' ? t('errors.tooLong') : t('errors.message'),
    ),
    defaultValues: { body: '' },
  });

  async function send(body: ReporterMessageInput) {
    setError(null);

    const result = await attempt(() =>
      reporterIssuesControllerReply({
        client: browserApi,
        path: { reference },
        headers: { 'x-issue-token': token },
        body,
      }),
    );

    if (!result.ok) {
      setError(problemText(result));
      return;
    }

    reset();
    onSent(reporterIssueSchema.parse(result.data));
  }

  return (
    <Form
      aria-label={t('follow.replyForm')}
      className="flex flex-col gap-3"
      validationBehavior="aria"
      onSubmit={(event) => void handleSubmit(send)(event)}
    >
      {error && <Problem message={error} />}
      <FormTextField
        isRequired={false}
        multiline
        rows={4}
        control={control}
        label={t('follow.replyLabel')}
        name="body"
      />
      <PendingButton
        icon={PaperPlane}
        className="self-start"
        isPending={formState.isSubmitting}
        type="submit"
      >
        {t('follow.sendReply')}
      </PendingButton>
    </Form>
  );
}

export function FollowIssue() {
  const t = useTranslations('issues');
  const language = languageOf(useLocale());
  const when = (value: string) => formatDateTimeIn(value, { timeZone: HOME_TIME_ZONE, language });
  const reference = decodeURIComponent(useParams<{ reference: string }>().reference).toUpperCase();
  const { state, retry, replace } = useReporterIssue(reference);

  if (state.kind === 'missing') {
    return (
      <EmptyState headingLevel="h1" icon={CircleExclamation} title={t('follow.missingTitle')}>
        {t('follow.missingBody')}
      </EmptyState>
    );
  }

  if (state.kind === 'unreachable') {
    return (
      <EmptyState
        action={<Button onPress={retry}>{t('follow.retry')}</Button>}
        headingLevel="h1"
        icon={CircleExclamation}
        title={t('follow.unreachableTitle')}
      >
        {t('follow.unreachableBody')}
      </EmptyState>
    );
  }

  if (state.kind === 'loading') {
    return (
      <div aria-busy="true" aria-label={t('loading')} className="flex flex-col gap-4" role="status">
        <Skeleton className="h-8 w-64 rounded-md" />
        <Skeleton className="h-40 w-full rounded-lg" />
      </div>
    );
  }

  const { issue, token } = state;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Paragraph size="sm" className="text-muted">
          <Link className="text-link" href={`/e/${issue.eventSlug}`}>
            {issue.eventName}
          </Link>{' '}
          · {issue.organiserName}
        </Paragraph>
        <Heading level={1} className="text-2xl leading-tight sm:text-3xl">
          {issue.summary}
        </Heading>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Chip color={STATUS_COLORS[issue.status]} size="sm" variant="soft">
            {t(`statuses.${issue.status}`)}
          </Chip>
          <span className="text-muted">
            {t(`kinds.${issue.kind}`)} · <span className="font-mono">{issue.reference}</span>
          </span>
        </div>
        <Paragraph size="sm" className="text-muted">
          {t(`statusHints.${issue.status}`)}
        </Paragraph>
      </div>

      <dl className="grid gap-3 rounded-lg border border-border bg-surface p-4 text-sm sm:grid-cols-2">
        {[
          [t('follow.item'), issue.item],
          [t('follow.where'), issue.location],
          [t('follow.reported'), when(issue.createdAt)],
        ]
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div key={label} className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="break-words">{value}</dd>
            </div>
          ))}
        {issue.details && (
          <div className="flex flex-col gap-0.5 sm:col-span-2">
            <dt className="text-xs text-muted">{t('follow.details')}</dt>
            <dd className="whitespace-pre-line break-words">{issue.details}</dd>
          </div>
        )}
      </dl>

      <section aria-label={t('follow.conversation')} className="flex flex-col gap-3">
        <Heading level={2} className="text-base font-semibold plain-heading">
          {t('follow.conversation')}
        </Heading>
        {issue.messages.length === 0 ? (
          <Paragraph size="sm" className="text-muted">
            {t('follow.noReplies')}
          </Paragraph>
        ) : (
          <ol className="flex flex-col gap-3">
            {issue.messages.map((message) =>
              message.authorType === 'SYSTEM' ? (
                <li key={message.id} className="text-center text-xs text-muted">
                  {message.body} · {when(message.createdAt)}
                </li>
              ) : (
                <li
                  key={message.id}
                  className={`flex max-w-[85%] flex-col gap-1 rounded-lg p-3 ${
                    message.authorType === 'REPORTER'
                      ? 'self-end bg-default'
                      : 'self-start border border-border bg-surface'
                  }`}
                >
                  <span className="text-xs text-muted">
                    {message.authorType === 'REPORTER' ? t('follow.you') : issue.organiserName} ·{' '}
                    {when(message.createdAt)}
                  </span>
                  <Paragraph className="whitespace-pre-line break-words">{message.body}</Paragraph>
                </li>
              ),
            )}
          </ol>
        )}
      </section>

      {issue.canReply && <Reply reference={reference} token={token} onSent={replace} />}
    </div>
  );
}
