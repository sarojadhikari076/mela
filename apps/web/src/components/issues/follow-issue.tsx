'use client';

import { CircleExclamation, PaperPlane } from '@gravity-ui/icons';
import { Button, Chip, Form, Heading, Paragraph, Skeleton, Spinner } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  attempt,
  reporterIssuesControllerFind,
  reporterIssuesControllerReply,
} from '@ticketpulse/api-client';
import {
  ISSUE_KIND_LABELS,
  ISSUE_STATUS_LABELS,
  reporterIssueSchema,
  reporterMessageInputSchema,
  type ReporterIssue,
  type ReporterMessageInput,
} from '@ticketpulse/contracts';
import { formatDateTime } from '@ticketpulse/i18n';
import { EmptyState, FormTextField, Problem } from '@ticketpulse/ui';
import type { Route } from 'next';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';

import { browserApi } from '../../lib/browser-api';

/** UK-first (doc 00). Reporters have no saved timezone, and the event's isn't sent to them. */
const LONDON = 'Europe/London';

const STATUS_COLORS: Record<ReporterIssue['status'], 'default' | 'warning' | 'success'> = {
  OPEN: 'warning',
  IN_PROGRESS: 'warning',
  RESOLVED: 'success',
  CLOSED: 'default',
};

const STATUS_HINTS: Record<ReporterIssue['status'], string> = {
  OPEN: 'The team has your report, and hasn’t replied yet.',
  IN_PROGRESS: 'Someone on the team is dealing with it.',
  RESOLVED: 'The team marked this resolved. Reply if there’s still a problem, and it opens again.',
  CLOSED: 'The team closed this, so it can’t take replies.',
};

export type ReplyProps = {
  reference: string;
  token: string;
  onSent: (issue: ReporterIssue) => void;
};

function Reply({ reference, token, onSent }: ReplyProps) {
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState, reset } = useForm<ReporterMessageInput>({
    resolver: zodResolver(reporterMessageInputSchema),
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
      setError(result.message);
      return;
    }

    reset();
    onSent(reporterIssueSchema.parse(result.data));
  }

  return (
    <Form
      aria-label="Reply"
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
        label="Add a reply"
        name="body"
      />
      <Button className="self-start" isPending={formState.isSubmitting} type="submit">
        {({ isPending }) => (
          <>
            {isPending ? <Spinner color="current" size="sm" /> : <PaperPlane aria-hidden />}
            Send reply
          </>
        )}
      </Button>
    </Form>
  );
}

export function FollowIssue() {
  const reference = decodeURIComponent(useParams<{ reference: string }>().reference).toUpperCase();
  /** Undefined until the browser has read the fragment, which the server never sees. */
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [issue, setIssue] = useState<ReporterIssue | null | undefined>(undefined);

  useEffect(() => {
    const read = window.location.hash.slice(1) || null;

    queueMicrotask(() => {
      setToken(read);
    });

    if (!read) {
      return;
    }

    void attempt(() =>
      reporterIssuesControllerFind({
        client: browserApi,
        path: { reference },
        headers: { 'x-issue-token': read },
      }),
    ).then((result) => {
      setIssue(result.ok ? reporterIssueSchema.parse(result.data) : null);
    });
  }, [reference]);

  if (token === null || issue === null) {
    return (
      <EmptyState icon={CircleExclamation} title="We can’t open this report">
        Open it from the email we sent, because the link carries what proves it’s yours.
      </EmptyState>
    );
  }

  if (token === undefined || issue === undefined) {
    return (
      <div aria-busy="true" aria-label="Loading" className="flex flex-col gap-4" role="status">
        <Skeleton className="h-8 w-64 rounded-md" />
        <Skeleton className="h-40 w-full rounded-lg" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Paragraph size="sm" className="text-muted">
          <Link className="underline underline-offset-4" href={`/e/${issue.eventSlug}` as Route}>
            {issue.eventName}
          </Link>{' '}
          · {issue.organiserName}
        </Paragraph>
        <Heading level={1} className="text-2xl leading-tight sm:text-3xl">
          {issue.summary}
        </Heading>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Chip color={STATUS_COLORS[issue.status]} size="sm" variant="soft">
            {ISSUE_STATUS_LABELS[issue.status]}
          </Chip>
          <span className="text-muted">
            {ISSUE_KIND_LABELS[issue.kind]} · <span className="font-mono">{issue.reference}</span>
          </span>
        </div>
        <Paragraph size="sm" className="text-muted">
          {STATUS_HINTS[issue.status]}
        </Paragraph>
      </div>

      <dl className="grid gap-3 rounded-lg border border-border bg-surface p-4 text-sm sm:grid-cols-2">
        {[
          ['Item', issue.item],
          ['Where', issue.location],
          ['Reported', formatDateTime(issue.createdAt, { timeZone: LONDON })],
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
            <dt className="text-xs text-muted">Details</dt>
            <dd className="whitespace-pre-line break-words">{issue.details}</dd>
          </div>
        )}
      </dl>

      <section aria-label="Conversation" className="flex flex-col gap-3">
        <Heading
          level={2}
          className="text-base font-semibold normal-case [font-family:inherit] [font-stretch:100%]"
        >
          Conversation
        </Heading>
        {issue.messages.length === 0 ? (
          <Paragraph size="sm" className="text-muted">
            No replies yet. We’ll email you when there is one.
          </Paragraph>
        ) : (
          <ol className="flex flex-col gap-3">
            {issue.messages.map((message) =>
              message.authorType === 'SYSTEM' ? (
                <li key={message.id} className="text-center text-xs text-muted">
                  {message.body} · {formatDateTime(message.createdAt, { timeZone: LONDON })}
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
                    {message.authorType === 'REPORTER' ? 'You' : issue.organiserName} ·{' '}
                    {formatDateTime(message.createdAt, { timeZone: LONDON })}
                  </span>
                  <Paragraph className="whitespace-pre-line break-words">{message.body}</Paragraph>
                </li>
              ),
            )}
          </ol>
        )}
      </section>

      {issue.canReply && <Reply reference={reference} token={token} onSent={setIssue} />}
    </div>
  );
}
