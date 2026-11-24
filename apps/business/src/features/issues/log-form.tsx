import { zodResolver } from '@hookform/resolvers/zod';
import {
  ISSUE_KINDS,
  ISSUE_SHORT_MAX,
  ISSUE_SUMMARY_MAX,
  ISSUE_TEXT_MAX,
  type EventView,
  type LogIssue,
} from '@mela/contracts';
import { Button } from 'heroui-native';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

import { Choice } from '../../shared/choice';
import { useDiscardGuard } from '../../shared/discard-guard';
import { ChoiceField, FormField, Notice } from '../../shared/form-parts';

type LogWords = ReturnType<typeof useTranslations<'issues'>>;

/** Something handed in or spotted, as the dashboard logs it, in the account's words. */
const logSchema = (t: LogWords) =>
  z.object({
    kind: z.enum(ISSUE_KINDS),
    summary: z.string().trim().min(1, t('summaryNeeded')).max(ISSUE_SUMMARY_MAX, t('tooLong')),
    item: z.string().trim().max(ISSUE_SHORT_MAX, t('tooLong')),
    location: z.string().trim().max(ISSUE_SHORT_MAX, t('tooLong')),
    details: z.string().trim().max(ISSUE_TEXT_MAX, t('tooLong')),
  });

type LogValues = z.infer<ReturnType<typeof logSchema>>;

export type LogFormProps = {
  events: EventView[];
  /** The event it's logged at to start with, when an event's own Issues page opened it. */
  startEventId?: string;
  /** Null once logged, else why not. */
  onLog: (eventId: string, issue: LogIssue) => Promise<string | null>;
};

/**
 * Logging an item handed in or a problem the team spotted (doc 23's M5), at one of the events on
 * sale; a found item is then matched to a lost report from its own screen.
 */
export function LogForm({ events, startEventId, onLog }: LogFormProps) {
  const t = useTranslations('issues');
  const schema = useMemo(() => logSchema(t), [t]);
  const [eventId, setEventId] = useState(
    events.find(({ id }) => id === startEventId)?.id ?? events[0]?.id ?? '',
  );
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      kind: 'FOUND_ITEM',
      summary: '',
      item: '',
      location: '',
      details: '',
    } satisfies LogValues,
  });
  useDiscardGuard(formState);
  const log = handleSubmit(async (values) => {
    setProblem(null);
    setProblem(await onLog(eventId, values));
  });

  if (events.length === 0) {
    return <Notice status="warning" title={t('failedEvents')} />;
  }

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      {events.length > 1 && (
        <Choice
          isLabelShown
          isOpenEnded
          label={t('event')}
          onChange={setEventId}
          options={events.map(({ id, name }) => ({ value: id, label: name }))}
          value={eventId}
        />
      )}
      <ChoiceField
        control={control}
        label={t('log.kind')}
        name="kind"
        options={ISSUE_KINDS.map((value) => ({ value, label: t(`kind.${value}`) }))}
      />
      <FormField
        control={control}
        description={t('log.summaryHint')}
        kind="note"
        label={t('log.summary')}
        name="summary"
      />
      <FormField control={control} kind="familyName" label={t('log.item')} name="item" />
      <FormField control={control} kind="familyName" label={t('log.where')} name="location" />
      <FormField control={control} kind="note" label={t('log.details')} name="details" />
      <Button
        isDisabled={formState.isSubmitting}
        onPress={() => {
          void log();
        }}
      >
        {t('log.submit')}
      </Button>
    </View>
  );
}
