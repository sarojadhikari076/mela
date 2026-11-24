'use client';

import { Clock } from '@gravity-ui/icons';
import { Paragraph, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, eventLifecycleControllerSchedule } from '@mela/api-client';
import type { EventView } from '@mela/contracts';
import { Form, FormSheet, PendingButton, Problem } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { useStaleProblem } from '../../lib/browser/use-stale-problem';
import { instantToWallClock, wallClockToInstant } from '../../lib/event-times';
import { DateTimeField } from '../../shared/forms/date-time-field';

type ActionWords = ReturnType<typeof useTranslations<'eventActions'>>;

const formSchema = (t: ActionWords) =>
  z.object({ publishAt: z.string().min(1, t('publishAtRequired')) });

type FormValues = z.infer<ReturnType<typeof formSchema>>;

export type SchedulePublishDialogProps = {
  organizationId: string;
  event: EventView;
  onClose: () => void;
};

export function SchedulePublishDialog({
  organizationId,
  event,
  onClose,
}: SchedulePublishDialogProps) {
  const t = useTranslations('eventActions');
  const sayFailure = useStaleProblem(t('conflict'));
  const router = useRouter();
  const [problem, setProblem] = useState<string | null>(null);
  // Every rule here is the form's own, already in the account's language.
  const resolver = useMemo(() => zodResolver(formSchema(t)), [t]);
  const { control, handleSubmit, formState } = useForm<FormValues>({
    resolver,
    defaultValues: {
      publishAt: event.publishAt ? instantToWallClock(event.publishAt, event.timezone) : '',
    },
    mode: 'onTouched',
  });

  async function schedule({ publishAt }: FormValues) {
    setProblem(null);

    const result = await attempt(() =>
      eventLifecycleControllerSchedule({
        client: browserApi,
        path: { orgId: organizationId, eventId: event.id },
        headers: { 'If-Match': String(event.version) },
        body: { publishAt: wallClockToInstant(publishAt, event.timezone) },
      }),
    );

    if (!result.ok) {
      // Worded as the event's other lifecycle actions are, because this schedule hangs off the
      // event's version: if it moved, the page's event is stale and reloading is what fixes it.
      setProblem(sayFailure(result));
      return;
    }

    toast.success(t('publishScheduled'));
    onClose();
    router.refresh();
  }

  return (
    <FormSheet title={t('schedulePublish')} onClose={onClose}>
      <Form
        className="flex flex-col gap-4"
        validationBehavior="aria"
        onSubmit={(submitEvent) => void handleSubmit(schedule)(submitEvent)}
      >
        <Paragraph size="sm" className="text-muted">
          {t('scheduleHint', { timezone: event.timezone })}
        </Paragraph>
        <DateTimeField control={control} name="publishAt" label={t('publishAt')} />
        {problem && <Problem message={problem} />}
        <PendingButton icon={Clock} fullWidth type="submit" isPending={formState.isSubmitting}>
          {t('schedulePublish')}
        </PendingButton>
      </Form>
    </FormSheet>
  );
}
