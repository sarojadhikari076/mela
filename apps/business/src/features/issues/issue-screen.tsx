import type { IssueDetail } from '@mela/contracts';
import { formatDateTimeIn } from '@mela/i18n';
import { BELOW_HEADER, Screen } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import {
  Button,
  Card,
  Chip,
  Description,
  Label,
  Separator,
  TextArea,
  TextField,
} from 'heroui-native';
import { Fragment, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';
import { Notice } from '../../shared/form-parts';

type Status = IssueDetail['status'];

/** Someone the issue can be given to. */
export type Assignee = { userId: string; name: string };

export type IssueScreenProps = {
  issue: IssueDetail;
  /** Undefined until the API has answered. */
  assignees: Assignee[] | undefined;
  /** Whether the role works issues; one that only reads sees the thread. */
  canWrite: boolean;
  timeZone: string;
  isBusy: boolean;
  onStatus: (status: Status) => void;
  onUrgent: (isUrgent: boolean) => void;
  onAssign: (userId: string | null) => void;
  /** Null once sent, else why not. */
  onSend: (body: string, isInternal: boolean) => Promise<string | null>;
};

/** Where an issue can go from where it is: on, done or closed, or back open. */
const NEXT: Record<Status, readonly Status[]> = {
  OPEN: ['IN_PROGRESS', 'RESOLVED', 'CLOSED'],
  IN_PROGRESS: ['RESOLVED', 'CLOSED'],
  RESOLVED: ['OPEN'],
  CLOSED: ['OPEN'],
};

const NOBODY = 'nobody';

type CardSectionProps = { title: string; children: ReactNode };

function CardSection({ title, children }: CardSectionProps) {
  return (
    <View className="gap-3">
      <Text accessibilityRole="header" className="text-lg font-semibold text-foreground">
        {title}
      </Text>
      <Card>
        <Card.Body className="gap-2">{children}</Card.Body>
      </Card>
    </View>
  );
}

type FactProps = { label: string; value: string };

function Fact({ label, value }: FactProps) {
  return value === '' ? null : (
    <View accessible className="gap-0.5">
      <Text className="text-sm text-muted">{label}</Text>
      <Text className="text-base text-foreground">{value}</Text>
    </View>
  );
}

type TriageProps = Pick<
  IssueScreenProps,
  'issue' | 'assignees' | 'isBusy' | 'onStatus' | 'onUrgent' | 'onAssign'
>;

/** Moving it on, marking it urgent, and giving it to someone. */
function Triage({ issue, assignees, isBusy, onStatus, onUrgent, onAssign }: TriageProps) {
  const t = useTranslations('issues.triage');
  const isUrgent = issue.priority === 'URGENT';

  return (
    <View className="gap-4">
      <View className="flex-row flex-wrap gap-2">
        {NEXT[issue.status].map((status) => (
          <Button
            isDisabled={isBusy}
            key={status}
            onPress={() => {
              onStatus(status);
            }}
            size="sm"
            variant={status === 'RESOLVED' ? 'primary' : 'secondary'}
          >
            {t(`to.${status}`)}
          </Button>
        ))}
        <Button
          isDisabled={isBusy}
          onPress={() => {
            onUrgent(!isUrgent);
          }}
          size="sm"
          variant={isUrgent ? 'secondary' : 'danger-soft'}
        >
          {isUrgent ? t('notUrgent') : t('markUrgent')}
        </Button>
      </View>
      {assignees && (
        <Choice
          isLabelShown
          label={t('assignedTo')}
          onChange={(value) => {
            onAssign(value === NOBODY ? null : value);
          }}
          options={[
            { value: NOBODY, label: t('nobody') },
            ...assignees.map(({ userId, name }) => ({ value: userId, label: name })),
          ]}
          value={issue.assigneeId ?? NOBODY}
        />
      )}
    </View>
  );
}

type ThreadProps = { issue: IssueDetail; timeZone: string };

/** The conversation: the reporter's words, the team's replies, and the team's own notes. */
function Thread({ issue, timeZone }: ThreadProps) {
  const t = useTranslations('issues.thread');
  const language = useLocale();

  return (
    <CardSection title={t('conversation')}>
      {issue.messages.length === 0 ? (
        <Text className="text-sm text-muted">{t('nothingYet')}</Text>
      ) : (
        issue.messages.map((message, index) => (
          <Fragment key={message.id}>
            {index > 0 && <Separator />}
            <View accessible className="gap-1 py-1">
              <Text className="text-sm text-muted">
                {`${message.authorName} · ${formatDateTimeIn(message.createdAt, {
                  timeZone,
                  language,
                })}${message.isInternal ? t('teamOnly') : ''}`}
              </Text>
              <Text
                className={
                  message.authorType === 'SYSTEM'
                    ? 'text-sm text-muted'
                    : 'text-base text-foreground'
                }
              >
                {message.body}
              </Text>
            </View>
          </Fragment>
        ))
      )}
    </CardSection>
  );
}

type ComposerProps = Pick<IssueScreenProps, 'issue' | 'onSend'>;

/**
 * A reply the reporter is emailed and sees on their report, or a note only the team sees. An
 * issue the team logged has nobody to reply to, so it takes notes alone.
 */
function Composer({ issue, onSend }: ComposerProps) {
  const t = useTranslations('issues');
  const canReply = issue.source !== 'STAFF' && issue.reporterEmail !== '';
  const [isNote, setIsNote] = useState(!canReply);
  const [body, setBody] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const name = issue.reporterName || t('thread.reporter');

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
    <View className="gap-3">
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
        <Label>{isNote ? t('thread.teamNote') : t('thread.reply')}</Label>
        <TextArea
          accessibilityLabel={isNote ? t('thread.teamNote') : t('thread.reply')}
          onChangeText={setBody}
          placeholder={t('composer')}
          value={body}
        />
        <Description>{isNote ? t('thread.noteHint') : t('thread.replyHint', { name })}</Description>
      </TextField>
      {problem !== null && <Notice status="danger" title={problem} />}
      <Button
        isDisabled={isSending || body.trim() === ''}
        onPress={() => {
          void send();
        }}
      >
        {isNote ? t('thread.addNote') : t('thread.sendReply')}
      </Button>
    </View>
  );
}

/**
 * An issue on its own screen (doc 23's M5), as the dashboard's drawer: what it's about and who
 * reported it, moving it on, its urgency and who has it, and its thread with a reply or a note.
 */
export function IssueScreen(props: IssueScreenProps) {
  const t = useTranslations('issues');
  const language = useLocale();
  const { issue, canWrite, timeZone } = props;
  const contact = [issue.reporterEmail, issue.reporterPhone].filter((part) => part !== '');

  return (
    <Screen edges={BELOW_HEADER}>
      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentContainerClassName="gap-6 p-6"
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
      >
        <View className="gap-2">
          <Text accessibilityRole="header" className="text-2xl font-bold text-foreground">
            {issue.summary}
          </Text>
          <Text className="text-sm text-muted">
            {`${issue.reference} · ${t(`kind.${issue.kind}`)} · ${issue.eventName}`}
          </Text>
          <View className="flex-row flex-wrap gap-2">
            <Chip
              color={issue.status === 'RESOLVED' ? 'success' : 'default'}
              size="sm"
              variant="soft"
            >
              {t(`status.${issue.status}`)}
            </Chip>
            {issue.priority === 'URGENT' && (
              <Chip color="danger" size="sm" variant="soft">
                {t('urgent')}
              </Chip>
            )}
            {issue.needsReply && (
              <Chip color="warning" size="sm" variant="soft">
                {t('waiting')}
              </Chip>
            )}
          </View>
        </View>
        {canWrite && <Triage {...props} />}
        <CardSection title={t('drawer.report')}>
          <Fact label={t('drawer.reportedBy')} value={issue.reporterName} />
          <Fact label={t('drawer.contact')} value={contact.join(' · ')} />
          <Fact label={t('drawer.item')} value={issue.item} />
          <Fact label={t('drawer.where')} value={issue.location} />
          <Fact label={t('drawer.when')} value={issue.when} />
          <Fact label={t('drawer.order')} value={issue.orderCode ?? ''} />
          <Fact
            label={t('drawer.reported')}
            value={formatDateTimeIn(issue.createdAt, { timeZone, language })}
          />
          <Fact label={t('drawer.details')} value={issue.details} />
        </CardSection>
        <Thread issue={issue} timeZone={timeZone} />
        {canWrite && <Composer issue={issue} onSend={props.onSend} />}
      </ScrollView>
    </Screen>
  );
}
