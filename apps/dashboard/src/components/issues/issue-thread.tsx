'use client';

import { PaperPlane } from '@gravity-ui/icons';
import {
  Button,
  Label,
  Paragraph,
  Radio,
  RadioGroup,
  Spinner,
  TextArea,
  TextField,
  toast,
} from '@heroui/react';
import { attempt, issuesControllerAddMessage } from '@ticketpulse/api-client';
import { ISSUE_TEXT_MAX, issueDetailSchema, type IssueDetail } from '@ticketpulse/contracts';
import { formatDateTime } from '@ticketpulse/i18n';
import { Problem } from '@ticketpulse/ui';
import { useRef, useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';

const LONDON = 'Europe/London';

export type ThreadProps = { issue: IssueDetail };

/** Every reply and note on a report, oldest first, with a note marked as internal. */
export function Thread({ issue }: ThreadProps) {
  if (issue.messages.length === 0) {
    return (
      <Paragraph size="sm" className="text-muted">
        Nothing yet.
      </Paragraph>
    );
  }

  return (
    <ol aria-label="Conversation" className="flex flex-col gap-3">
      {issue.messages.map((message) =>
        message.authorType === 'SYSTEM' ? (
          <li key={message.id} className="text-xs text-muted">
            {message.body} · {formatDateTime(message.createdAt, { timeZone: LONDON })}
            {message.isInternal && ' · Team only'}
          </li>
        ) : (
          <li
            key={message.id}
            className={`flex flex-col gap-1 rounded-lg p-3 ${
              message.isInternal
                ? 'border border-dashed border-warning bg-surface'
                : message.authorType === 'REPORTER'
                  ? 'bg-default'
                  : 'border border-border bg-surface'
            }`}
          >
            <span className="flex flex-wrap items-center gap-2 text-xs text-muted">
              <span className="font-medium text-foreground">{message.authorName}</span>
              {message.authorType === 'REPORTER'
                ? 'Reporter'
                : message.isInternal
                  ? 'Note for the team'
                  : 'Reply'}
              <span>· {formatDateTime(message.createdAt, { timeZone: LONDON })}</span>
            </span>
            <Paragraph size="sm" className="whitespace-pre-line break-words">
              {message.body}
            </Paragraph>
          </li>
        ),
      )}
    </ol>
  );
}

export type ComposerProps = {
  issue: IssueDetail;
  organizationId: string;
  onSaved: (issue: IssueDetail) => void;
};

/**
 * Saying something: a reply the reporter is emailed, or a note only the team sees. A reply typed
 * while a note is still saving must not be wiped when that note's answer arrives, which is why the
 * field is read from the form rather than from state the live update can replace.
 */
export function Composer({ issue, organizationId, onSaved }: ComposerProps) {
  const canReply = issue.source !== 'STAFF' && issue.status !== 'CLOSED';
  const [mode, setMode] = useState<'reply' | 'note'>(canReply ? 'reply' : 'note');
  const [body, setBody] = useState('');
  // What's in the box now, which a reply can't read from its own render: the live update can show a
  // sent note before its request returns, and anything typed by then must survive the clear below.
  const latest = useRef('');
  const [error, setError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const isNote = mode === 'note' || !canReply;

  const write = (text: string) => {
    latest.current = text;
    setBody(text);
  };

  async function send() {
    const body = latest.current;

    if (!body.trim()) {
      setError('Write a message');
      return;
    }

    setIsSending(true);
    setError(null);

    const result = await attempt(() =>
      issuesControllerAddMessage({
        client: browserApi,
        path: { orgId: organizationId, issueId: issue.id },
        body: { body, isInternal: isNote },
      }),
    );

    setIsSending(false);

    if (!result.ok) {
      setError(result.message);
      return;
    }

    // Only what was sent is cleared. Someone may have started the next message already.
    if (latest.current === body) {
      write('');
    }

    toast.success(isNote ? 'Note added' : `Reply emailed to ${issue.reporterName}`);
    onSaved(issueDetailSchema.parse(result.data));
  }

  return (
    <div className="flex flex-col gap-3">
      {canReply && (
        <RadioGroup
          aria-label="Who sees it"
          orientation="horizontal"
          value={mode}
          onChange={(value) => {
            setMode(value === 'note' ? 'note' : 'reply');
          }}
        >
          {(
            [
              ['reply', `Reply to ${issue.reporterName}`],
              ['note', 'Note for the team'],
            ] as const
          ).map(([value, label]) => (
            <Radio key={value} value={value}>
              <Radio.Content>
                <Radio.Control>
                  <Radio.Indicator />
                </Radio.Control>
                {label}
              </Radio.Content>
            </Radio>
          ))}
        </RadioGroup>
      )}
      {error && <Problem message={error} />}
      <TextField
        fullWidth
        isInvalid={Boolean(error)}
        maxLength={ISSUE_TEXT_MAX}
        value={body}
        onChange={write}
      >
        <Label>{isNote ? 'Note' : 'Reply'}</Label>
        <TextArea rows={4} />
      </TextField>
      <Paragraph size="xs" className="text-muted">
        {isNote
          ? 'Only your team sees notes.'
          : `${issue.reporterName} is emailed this, and sees it on their report.`}
      </Paragraph>
      <Button className="self-start" isPending={isSending} onPress={() => void send()}>
        {({ isPending }) => (
          <>
            {isPending ? <Spinner color="current" size="sm" /> : <PaperPlane aria-hidden />}
            {isNote ? 'Add note' : 'Send reply'}
          </>
        )}
      </Button>
    </div>
  );
}
