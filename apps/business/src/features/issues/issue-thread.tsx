import type { IssueDetail } from '@mela/contracts';
import { formatDayMonthIn, formatTimeIn } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { EmptyState } from '@mela/native/ui/empty-state';
import { Icon } from '@mela/native/ui/icon';
import { Button, Card, cn, Description, Label, TextArea, TextField } from 'heroui-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';
import { Notice } from '../../shared/form-parts';

type Message = IssueDetail['messages'][number];

/** Each kind of message's bubble: the reporter's grey, a reply in the text colour, a note amber. */
function bubbleOf({ authorType, isInternal }: Message) {
  if (isInternal) {
    return { bubble: 'bg-warning-soft rounded-br-md', words: 'text-foreground', isTeam: true };
  }

  return authorType === 'REPORTER'
    ? { bubble: 'bg-default rounded-bl-md', words: 'text-default-foreground', isTeam: false }
    : { bubble: 'bg-foreground rounded-br-md', words: 'text-background', isTeam: true };
}

type MessageProps = { message: Message; timeZone: string };

/**
 * One message, as a chat draws it (decision 1015): the reporter's on the left, the team's replies
 * and notes on the right, each with who wrote it and when over it; a note says only the team sees
 * it. What Mela says by itself sits centred and quiet, between them.
 */
function MessageBubble({ message, timeZone }: MessageProps) {
  const t = useTranslations('issues.thread');
  const language = useLocale();
  const zone = { timeZone, language };
  const when = `${formatDayMonthIn(message.createdAt, zone)}, ${formatTimeIn(message.createdAt, zone)}`;

  if (message.authorType === 'SYSTEM') {
    return (
      <View accessible className="items-center gap-0.5 px-6">
        <Text className="text-center text-xs text-muted">{`${message.authorName} · ${when}`}</Text>
        <Text className="text-center text-sm text-muted">{message.body}</Text>
      </View>
    );
  }

  const look = bubbleOf(message);

  return (
    <View
      accessible
      className={cn(
        'max-w-[85%] gap-1',
        look.isTeam ? 'items-end self-end' : 'items-start self-start',
      )}
    >
      <View className="flex-row items-center gap-1 px-1">
        {message.isInternal && <Icon name="lock" size={11} tone="warning" weight="semibold" />}
        <Text className="text-xs text-muted">
          {`${message.authorName} · ${when}${message.isInternal ? t('teamOnly') : ''}`}
        </Text>
      </View>
      <View
        className={cn('rounded-3xl px-4 py-2.5', look.bubble)}
        style={{ borderCurve: 'continuous' }}
      >
        <Text className={cn('text-base', look.words)}>{message.body}</Text>
      </View>
    </View>
  );
}

type ThreadProps = { issue: IssueDetail; timeZone: string };

/** The conversation, oldest first: the reporter's words, the team's replies, and the team's notes. */
export function Thread({ issue, timeZone }: ThreadProps) {
  const t = useTranslations('issues.thread');

  if (issue.messages.length === 0) {
    return <EmptyState icon="message" isFramed title={t('nothingYet')} />;
  }

  return (
    <Card className="gap-4 p-4">
      {issue.messages.map((message) => (
        <MessageBubble key={message.id} message={message} timeZone={timeZone} />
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
 * A reply the reporter is emailed and sees on their report, or a note only the team sees. An
 * issue the team logged has nobody to reply to, so it takes notes alone.
 */
export function Composer({ issue, onSend }: ComposerProps) {
  const t = useTranslations('issues');
  const canReply = issue.source !== 'STAFF' && issue.reporterEmail !== '';
  const [isNote, setIsNote] = useState(!canReply);
  const [body, setBody] = useState('');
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
      setBody('');
    }
  };

  return (
    <View className="gap-4">
      {canReply && (
        <Choice
          isLabelShown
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
      )}
      <TextField>
        <Label>{label}</Label>
        <TextArea
          accessibilityLabel={label}
          onChangeText={setBody}
          placeholder={t('composer')}
          value={body}
        />
        <Description>{isNote ? t('thread.noteHint') : t('thread.replyHint', { name })}</Description>
      </TextField>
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
