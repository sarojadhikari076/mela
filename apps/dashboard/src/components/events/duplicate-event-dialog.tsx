'use client';

import { Copy } from '@gravity-ui/icons';
import { Form, Paragraph, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, eventLifecycleControllerDuplicate } from '@mela/api-client';
import { eventDuplicateSchema, type EventView } from '@mela/contracts';
import { FormSheet, FormTextField, Problem, PendingButton } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { useResolver } from '../../lib/browser/use-resolver';
import { suggestCopyName, suggestCopyStart } from '../../lib/event-copy';
import { wallClockToInstant } from '../../lib/event-times';
import { DateTimeField } from '../../shared/forms/date-time-field';

type ActionWords = ReturnType<typeof useTranslations<'eventActions'>>;

const formSchema = (t: ActionWords) =>
  eventDuplicateSchema.extend({ startsAt: z.string().min(1, t('startsRequired')) });

type FormValues = z.infer<ReturnType<typeof formSchema>>;

export type DuplicateEventDialogProps = {
  organizationId: string;
  event: EventView;
  onClose: () => void;
};

export function DuplicateEventDialog({
  organizationId,
  event,
  onClose,
}: DuplicateEventDialogProps) {
  const router = useRouter();
  const t = useTranslations('eventActions');
  const sayProblem = useProblem();
  const [problem, setProblem] = useState<string | null>(null);
  const resolver = useMemo(() => zodResolver(formSchema(t)), [t]);
  const { control, handleSubmit, formState } = useForm<FormValues>({
    resolver: useResolver(resolver),
    defaultValues: {
      name: suggestCopyName(event.name, (name) => t('copyName', { name })),
      startsAt: suggestCopyStart(event.startsAt, event.timezone),
    },
    mode: 'onTouched',
  });

  async function duplicate({ name, startsAt }: FormValues) {
    setProblem(null);

    const result = await attempt(() =>
      eventLifecycleControllerDuplicate({
        client: browserApi,
        path: { orgId: organizationId, eventId: event.id },
        body: { name, startsAt: wallClockToInstant(startsAt, event.timezone) },
      }),
    );

    if (!result.ok || !result.data) {
      setProblem(result.ok ? null : sayProblem(result));
      return;
    }

    toast.success(t('duplicated', { name: result.data.name }));
    onClose();
    router.push(`/events/${result.data.slug}`);
    router.refresh();
  }

  return (
    <FormSheet title={t('duplicateEvent')} onClose={onClose}>
      <Form
        className="flex flex-col gap-4"
        validationBehavior="aria"
        onSubmit={(submitEvent) => void handleSubmit(duplicate)(submitEvent)}
      >
        <Paragraph size="sm" className="text-muted">
          {t('duplicateHint')}
        </Paragraph>
        <FormTextField control={control} name="name" label={t('eventName')} />
        <DateTimeField
          control={control}
          name="startsAt"
          label={t('starts')}
          description={t('startsHint')}
        />
        {problem && <Problem message={problem} />}
        <PendingButton icon={Copy} fullWidth type="submit" isPending={formState.isSubmitting}>
          {t('duplicateEvent')}
        </PendingButton>
      </Form>
    </FormSheet>
  );
}
