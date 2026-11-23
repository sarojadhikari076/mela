import { languageOf, type ReporterIssue } from '@mela/contracts';
import { formatDayMonthIn, formatTimeIn } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Notice as Problem } from '@mela/native/ui/form-field';
import { Icon } from '@mela/native/ui/icon';
import { MessageBubble, type BubbleLook } from '@mela/native/ui/message-bubble';
import { Notice } from '@mela/native/ui/notice';
import { Button, Card, Chip, Label, TextArea, TextField } from 'heroui-native';
import { useState, type ReactElement } from 'react';
import { View, type RefreshControlProps } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { PageScroll } from '../../shared/page-frame';

type Message = ReporterIssue['messages'][number];

/** Whose a message is, to the buyer: their own on the right, the organiser's on the left. */
const lookOf = ({ authorType }: Message): BubbleLook =>
  authorType === 'SYSTEM' ? 'system' : authorType === 'REPORTER' ? 'ours' : 'theirs';

type ReplyBoxProps = {
  organiserName: string;
  /** Null once sent, else why not. */
  onSend: (body: string) => Promise<string | null>;
};

/** The buyer's answer, which the organiser is told of; a resolved report opens again with it. */
function ReplyBox({ organiserName, onSend }: ReplyBoxProps) {
  const t = useTranslations('help');
  const [body, setBody] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const send = async () => {
    setIsSending(true);
    setProblem(null);
    const said = await onSend(body.trim());

    setIsSending(false);
    setProblem(said);

    if (said === null) {
      setBody('');
    }
  };

  return (
    <View className="gap-3">
      <TextField>
        <Label>{t('replyLabel')}</Label>
        <TextArea
          accessibilityLabel={t('replyLabel')}
          onChangeText={setBody}
          placeholder={t('replyPlaceholder', { organiser: organiserName })}
          value={body}
        />
      </TextField>
      {problem !== null && <Problem status="danger" title={problem} />}
      <Button
        isDisabled={isSending || body.trim() === ''}
        onPress={() => {
          void send();
        }}
      >
        <Icon name="send" size={16} tone="accent-foreground" />
        <Button.Label>{t('sendReply')}</Button.Label>
      </Button>
    </View>
  );
}

export type ProblemScreenProps = {
  issue: ReporterIssue;
  onReply: ReplyBoxProps['onSend'];
  refreshControl: ReactElement<RefreshControlProps>;
};

/**
 * A problem the buyer reported, as its reporter sees it (doc 23's B6): what it's about and where it
 * stands, the conversation with the organiser oldest first, and the buyer's answer under it. Team
 * notes, assignment and priority never reach it (decision 269).
 */
export function ProblemScreen({ issue, onReply, refreshControl }: ProblemScreenProps) {
  const t = useTranslations('help');
  const language = languageOf(useLocale());
  // A conversation is read on the phone's own clocks, as its messages app tells them.
  const zone = { timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, language };
  const whenOf = (at: string) => `${formatDayMonthIn(at, zone)}, ${formatTimeIn(at, zone)}`;

  return (
    <PageScroll hasFields refreshControl={refreshControl}>
      <View className="gap-2">
        <View className="flex-row flex-wrap items-center gap-2">
          <Chip
            color={issue.status === 'RESOLVED' ? 'success' : 'default'}
            size="sm"
            variant="soft"
          >
            {t(`statuses.${issue.status}`)}
          </Chip>
          <Text className="text-sm text-muted">{`${issue.reference} · ${t(`kinds.${issue.kind}`)}`}</Text>
        </View>
        <Text
          accessibilityRole="header"
          className="text-[28px] font-bold leading-[34px] text-foreground"
        >
          {issue.summary}
        </Text>
        <Text className="text-base text-muted">
          {t('threadLead', { event: issue.eventName, organiser: issue.organiserName })}
        </Text>
      </View>
      <Card className="gap-4 p-4">
        <MessageBubble
          author={t('you')}
          body={issue.details === '' ? issue.summary : issue.details}
          look="ours"
          when={whenOf(issue.createdAt)}
        />
        {issue.messages.map((message) => (
          <MessageBubble
            author={message.authorType === 'REPORTER' ? t('you') : message.authorName}
            body={message.body}
            key={message.id}
            look={lookOf(message)}
            when={whenOf(message.createdAt)}
          />
        ))}
      </Card>
      {issue.canReply ? (
        <ReplyBox onSend={onReply} organiserName={issue.organiserName} />
      ) : (
        <Notice icon="lock" isQuiet title={t('closed')} />
      )}
    </PageScroll>
  );
}
