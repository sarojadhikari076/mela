import { zodResolver } from '@hookform/resolvers/zod';
import {
  complaintReplySchema,
  LANGUAGE_NAMES,
  type PlatformComplaintDetail,
} from '@mela/contracts';
import { COMPLAINT_CATEGORY_LABELS, COMPLAINT_STATUS_LABELS, formatDate } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { Button, Chip } from 'heroui-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';

import { FormField, Notice } from '../../shared/form-parts';
import { SettingsPage } from '../../shared/settings-page';

export type ComplaintPageProps = {
  complaint: PlatformComplaintDetail;
  isMine: boolean;
  /** Undefined for support, who reads only. */
  onAssign?: () => void;
  onResolve?: () => void;
  /** Null once sent, else why not. */
  onReply?: (body: string) => Promise<string | null>;
};

type ReplyFormProps = { language: string; onReply: (body: string) => Promise<string | null> };

/** A reply, emailed to them as written, in the language they wrote in. */
function ReplyForm({ language, onReply }: ReplyFormProps) {
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState, reset } = useForm({
    resolver: zodResolver(complaintReplySchema),
    defaultValues: { body: '' },
  });
  const send = handleSubmit(async ({ body }) => {
    setProblem(null);

    const answer = await onReply(body);

    if (answer === null) {
      reset();
    } else {
      setProblem(answer);
    }
  });

  return (
    <View className="gap-3">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormField
        control={control}
        description={`Emailed to them as written. They wrote in ${language}.`}
        kind="paragraph"
        label="Reply"
        name="body"
      />
      <Button
        isDisabled={formState.isSubmitting}
        onPress={() => {
          void send();
        }}
      >
        Send reply
      </Button>
    </View>
  );
}

/** Who wrote, how to reach them, and what it's about. */
function Facts({ complaint }: Pick<ComplaintPageProps, 'complaint'>) {
  return (
    <ListCard look="inset">
      <ListRow title="From" value={complaint.name} />
      <ListRow subtitle={complaint.email} title="Email" />
      {complaint.phone !== '' && <ListRow title="Phone" value={complaint.phone} />}
      {complaint.orderCode !== null && <ListRow title="Order" value={complaint.orderCode} />}
      {complaint.organizationName !== null && (
        <ListRow title="Organiser" value={complaint.organizationName} />
      )}
      <ListRow title="About" value={COMPLAINT_CATEGORY_LABELS[complaint.category]} />
      <ListRow title="Who has it" value={complaint.assigneeName ?? 'Nobody yet'} />
      <ListRow title="Answer by" value={formatDate(complaint.dueAt)} />
    </ListCard>
  );
}

/** Its reference, and where it stands: overdue in red, open in amber, resolved in green. */
function Heading({ complaint }: Pick<ComplaintPageProps, 'complaint'>) {
  const isOpen = complaint.status !== 'RESOLVED';
  const isLate = complaint.isOverdue && isOpen;

  return (
    <View className="gap-2">
      <Text accessibilityRole="header" className="text-2xl font-bold text-foreground">
        {complaint.reference}
      </Text>
      <View className="flex-row items-center gap-2">
        <Chip color={isLate ? 'danger' : isOpen ? 'warning' : 'success'} size="sm" variant="soft">
          {isLate ? 'Overdue' : COMPLAINT_STATUS_LABELS[complaint.status]}
        </Chip>
        <Text className="text-[13px] text-muted">{`Sent ${formatDate(complaint.createdAt)}`}</Text>
      </View>
    </View>
  );
}

/**
 * One complaint in the console (decision 1029), the dashboard's on a phone: who wrote and about
 * what, their message and every reply as one conversation, a reply of one's own, and taking it or
 * resolving it.
 */
export function ComplaintPage({
  complaint,
  isMine,
  onAssign,
  onResolve,
  onReply,
}: ComplaintPageProps) {
  const isOpen = complaint.status !== 'RESOLVED';

  return (
    <SettingsPage>
      <Heading complaint={complaint} />
      <Facts complaint={complaint} />
      <Section title="Conversation">
        <ListCard look="inset">
          {[
            {
              id: complaint.id,
              authorName: complaint.name,
              body: complaint.message,
              createdAt: complaint.createdAt,
            },
            ...complaint.replies,
          ].map((entry) => (
            // Their message, then each reply, in full: the thread is what staff read.
            <View className="gap-1 px-4 py-3" key={entry.id}>
              <Text className="text-[13px] text-muted">
                {`${entry.authorName} · ${formatDate(entry.createdAt)}`}
              </Text>
              <Text className="text-[15px] text-foreground">{entry.body}</Text>
            </View>
          ))}
        </ListCard>
      </Section>
      {isOpen && onReply !== undefined && (
        <ReplyForm language={LANGUAGE_NAMES[complaint.language]} onReply={onReply} />
      )}
      {isOpen && onAssign !== undefined && onResolve !== undefined && (
        <View className="gap-3">
          <Button onPress={onAssign} variant="secondary">
            {isMine ? 'Hand it back' : 'Take it'}
          </Button>
          <Button onPress={onResolve} variant="secondary">
            Resolve
          </Button>
        </View>
      )}
    </SettingsPage>
  );
}
