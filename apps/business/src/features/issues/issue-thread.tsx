import type { IssueDetail } from '@mela/contracts';
import { formatDayMonthIn, formatTimeIn } from '@mela/i18n';
import { EmptyState } from '@mela/native/ui/empty-state';
import { FormGroup, WideRow } from '@mela/native/ui/form-group';
import { Icon } from '@mela/native/ui/icon';
import { MessageBubble, type BubbleLook } from '@mela/native/ui/message-bubble';
import { Segment } from '@mela/native/ui/segment';
import { Button, Card } from 'heroui-native';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { FormField, Notice } from '../../shared/form-parts';

type Message = IssueDetail['messages'][number];

/** Whose a message is, to the team: the reporter's, the team's reply, or the team's note. */
function lookOf({ authorType, isInternal }: Message): BubbleLook {
  if (authorType === 'SYSTEM') {
    return 'system';
  }

  if (isInternal) {
    return 'note';
  }

  return authorType === 'REPORTER' ? 'theirs' : 'ours';
}

type MessageProps = { message: Message; timeZone: string };

/** One message on the team's side: the reporter's on the left, the team's on the right. */
function TeamMessage({ message, timeZone }: MessageProps) {
  const t = useTranslations('issues.thread');
  const language = useLocale();
  const zone = { timeZone, language };

  return (
    <MessageBubble
      author={message.authorName}
      body={message.body}
      caption={message.isInternal ? t('teamOnly') : ''}
      look={lookOf(message)}
      when={`${formatDayMonthIn(message.createdAt, zone)}, ${formatTimeIn(message.createdAt, zone)}`}
    />
  );
}

type ThreadProps = { issue: IssueDetail; timeZone: string };

/** The conversation, oldest first: the reporter's words, the team's replies, and the team's notes. */
export function Thread({ issue, timeZone }: ThreadProps) {
  const t = useTranslations('issues.thread');

  if (issue.messages.length === 0) {
    return <EmptyState icon="message" isInline title={t('nothingYet')} />;
  }

  return (
    <Card className="gap-4 p-4">
      {issue.messages.map((message) => (
        <TeamMessage key={message.id} message={message} timeZone={timeZone} />
      ))}
    </Card>
  );
}

type ComposerProps = {
  issue: IssueDetail;
  /** Null once sent, else why not. */
  onSend: (body: string, isInternal: boolean) => Promise<string | null>;
};

/**
 * A reply the reporter is emailed and sees on their report, or a note only the team sees, in one
 * group (decision 1080): who sees it, then the words. An issue the team logged has nobody to reply to, so it takes notes alone.
 */
export function Composer({ issue, onSend }: ComposerProps) {
  const t = useTranslations('issues');
  const canReply = issue.source !== 'STAFF' && issue.reporterEmail !== '';
  const [isNote, setIsNote] = useState(!canReply);
  const { control, reset } = useForm({ defaultValues: { body: '' } });
  const body = useWatch({ control, name: 'body' });
  const [isSending, setIsSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const name = issue.reporterName || t('thread.reporter');
  const label = isNote ? t('thread.teamNote') : t('thread.reply');

  const send = async () => {
    setIsSending(true);
    setProblem(null);
    const said = await onSend(body.trim(), isNote);

    setIsSending(false);
    setProblem(said);

    if (said === null) {
      reset();
    }
  };

  return (
    <View className="gap-5">
      <FormGroup footer={isNote ? t('thread.noteHint') : t('thread.replyHint', { name })}>
        {canReply && (
          <WideRow>
            <Segment
              label={t('thread.whoSees')}
              onChange={(value) => {
                setIsNote(value === 'note');
              }}
              options={[
                { value: 'reply', label: t('thread.replyTo', { name }) },
                { value: 'note', label: t('thread.note') },
              ]}
              value={isNote ? 'note' : 'reply'}
            />
          </WideRow>
        )}
        <FormField
          control={control}
          kind="paragraph"
          label={label}
          name="body"
          placeholder={t('composer')}
        />
      </FormGroup>
      {problem !== null && <Notice status="danger" title={problem} />}
      <SendButton
        isDisabled={isSending || body.trim() === ''}
        isNote={isNote}
        onPress={() => {
          void send();
        }}
      />
    </View>
  );
}

type SendButtonProps = { isNote: boolean; isDisabled: boolean; onPress: () => void };

/** Sending: a reply as the page's main action, a note for the team a quieter one, locked. */
function SendButton({ isNote, isDisabled, onPress }: SendButtonProps) {
  const t = useTranslations('issues.thread');

  return (
    <Button isDisabled={isDisabled} onPress={onPress} variant={isNote ? 'secondary' : 'primary'}>
      <Icon
        name={isNote ? 'lock' : 'send'}
        size={16}
        tone={isNote ? 'accent-soft-foreground' : 'accent-foreground'}
      />
      <Button.Label>{isNote ? t('addNote') : t('sendReply')}</Button.Label>
    </Button>
  );
}
