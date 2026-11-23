import type { IssueDetail } from '@mela/contracts';
import { formatDayMonthIn, formatTimeIn } from '@mela/i18n';
import { SCROLLS_BELOW_HEADER, Screen } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import { Icon, type IconName } from '@mela/native/ui/icon';
import { Reveal } from '@mela/native/ui/reveal';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { Button, Chip, Switch } from 'heroui-native';
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';

import { Composer, Thread } from './issue-thread';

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

/** Each move's icon: resolving ticks it off, starting starts the clock, reopening goes back. */
const MOVE_ICONS: Record<Status, IconName> = {
  OPEN: 'undo',
  IN_PROGRESS: 'clock',
  RESOLVED: 'checkCircle',
  CLOSED: 'close',
};

const NOBODY = 'nobody';

type IssuePartProps = { issue: IssueDetail };

/**
 * What the issue is at a glance, laid out as a booking's page is (decision 1015): how it stands as
 * chips, what it's about as the page's title, and its reference, kind and event under it.
 */
function Headline({ issue }: IssuePartProps) {
  const t = useTranslations('issues');

  return (
    <View className="gap-1.5">
      <View className="flex-row flex-wrap gap-2 pb-0.5">
        <Chip color={issue.status === 'RESOLVED' ? 'success' : 'default'} size="sm" variant="soft">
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
      <Text accessibilityRole="header" className="text-2xl font-bold text-foreground">
        {issue.summary}
      </Text>
      <Text className="text-sm text-muted">
        {`${issue.reference} · ${t(`kind.${issue.kind}`)} · ${issue.eventName}`}
      </Text>
    </View>
  );
}

type TriageProps = Pick<
  IssueScreenProps,
  'issue' | 'assignees' | 'isBusy' | 'onStatus' | 'onUrgent' | 'onAssign'
>;

/**
 * Moving it on, resolving first, as buttons sharing one row; whether it's urgent, as a switch;
 * and giving it to someone (decision 1015).
 */
function Triage({ issue, assignees, isBusy, onStatus, onUrgent, onAssign }: TriageProps) {
  const t = useTranslations('issues.triage');
  const words = useTranslations('issues');
  const isUrgent = issue.priority === 'URGENT';

  return (
    <View className="gap-4">
      <View className="flex-row gap-2">
        {NEXT[issue.status].map((status) => {
          const isMain = status === 'RESOLVED';

          return (
            <Button
              className="flex-1"
              isDisabled={isBusy}
              key={status}
              onPress={() => {
                onStatus(status);
              }}
              size="sm"
              variant={isMain ? 'primary' : 'secondary'}
            >
              <Icon
                name={MOVE_ICONS[status]}
                size={15}
                tone={isMain ? 'accent-foreground' : 'accent-soft-foreground'}
              />
              <Button.Label>{t(`to.${status}`)}</Button.Label>
            </Button>
          );
        })}
      </View>
      <ListCard look="inset">
        <ListRow
          title={words('urgent')}
          trailing={
            <Switch
              accessibilityLabel={isUrgent ? t('notUrgent') : t('markUrgent')}
              isDisabled={isBusy}
              isSelected={isUrgent}
              onSelectedChange={onUrgent}
            />
          }
        />
      </ListCard>
      {assignees && (
        <Choice
          isLabelShown
          isOpenEnded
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

type ReportProps = IssuePartProps & { timeZone: string };

/**
 * What the reporter said (decision 405), as a contact card reads (decision 1015): each fact a row,
 * its value over its label, the empty ones left out; then their own words in full under them.
 */
function Report({ issue, timeZone }: ReportProps) {
  const t = useTranslations('issues.drawer');
  const language = useLocale();
  const zone = { timeZone, language };
  const contact = [issue.reporterEmail, issue.reporterPhone].filter((part) => part !== '');
  const facts = [
    { label: t('reportedBy'), value: issue.reporterName },
    { label: t('contact'), value: contact.join(' · ') },
    { label: t('item'), value: issue.item },
    { label: t('where'), value: issue.location },
    { label: t('when'), value: issue.when },
    { label: t('order'), value: issue.orderCode ?? '' },
    {
      label: t('reported'),
      value: `${formatDayMonthIn(issue.createdAt, zone)}, ${formatTimeIn(issue.createdAt, zone)}`,
    },
  ].filter(({ value }) => value !== '');

  return (
    <Section title={t('report')}>
      <ListCard>
        {facts.map(({ label, value }) => (
          <ListRow key={label} subtitle={label} title={value} titleLines={2} />
        ))}
      </ListCard>
      {issue.details !== '' && (
        <View accessible className="gap-1 pt-1">
          <Text className="text-sm text-muted">{t('details')}</Text>
          <Text className="text-base text-foreground">{issue.details}</Text>
        </View>
      )}
    </Section>
  );
}

type FrameProps = { children: ReactNode };

/**
 * The page's frame: the margins and gap between sections every page keeps (decision 1015), and a
 * page that scrolls clear of the keyboard for the reply, keeping a tap on Send while it's up.
 */
function Frame({ children }: FrameProps) {
  return (
    <Screen edges={SCROLLS_BELOW_HEADER}>
      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentContainerClassName="px-5 pb-3 pt-4"
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
      >
        <Reveal className="gap-6">{children}</Reveal>
      </ScrollView>
    </Screen>
  );
}

/**
 * An issue on its own screen (doc 23's M5), as the dashboard's drawer: what it's about and how it
 * stands, moving it on, its urgency and who has it, what the reporter said, and its thread with a
 * reply or a note.
 */
export function IssueScreen(props: IssueScreenProps) {
  const t = useTranslations('issues');
  const { issue, canWrite, timeZone } = props;

  return (
    <Frame>
      <View className="gap-4">
        <Headline issue={issue} />
        {canWrite && <Triage {...props} />}
      </View>
      <Report issue={issue} timeZone={timeZone} />
      <Section title={t('thread.conversation')}>
        <View className="gap-5">
          <Thread issue={issue} timeZone={timeZone} />
          {canWrite && <Composer issue={issue} onSend={props.onSend} />}
        </View>
      </Section>
    </Frame>
  );
}
