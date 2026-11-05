'use client';

import { Clock } from '@gravity-ui/icons';
import { Button, Form, Paragraph, Spinner, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, eventLifecycleControllerSchedule } from '@ticketpulse/api-client';
import type { EventView } from '@ticketpulse/contracts';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { instantToWallClock, wallClockToInstant } from '../../lib/event-times';
import { DateTimeField } from '../../shared/forms/date-time-field';
import { FormDialog } from '../../shared/forms/form-dialog';
import { FormError } from '../../shared/forms/form-error';

const formSchema = z.object({ publishAt: z.string().min(1, 'Choose when to publish') });

// Worded as the event's other lifecycle actions are, because this schedule hangs off the event's
// version: if it moved, the page's event is stale and reloading is what fixes it.
const CONFLICT = 'This event has changed. Reload the page and try again.';

type FormValues = z.infer<typeof formSchema>;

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
  const router = useRouter();
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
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
      setProblem(result.status === 409 ? CONFLICT : result.message);
      return;
    }

    toast.success('Publish scheduled');
    onClose();
    router.refresh();
  }

  return (
    <FormDialog title="Schedule publish" onClose={onClose}>
      <Form
        className="flex flex-col gap-4 p-1"
        validationBehavior="aria"
        onSubmit={(submitEvent) => void handleSubmit(schedule)(submitEvent)}
      >
        <Paragraph size="sm" className="text-muted">
          The event goes live by itself within a minute of this time, in {event.timezone}. If
          something on the checklist has come undone by then, it stays a draft and we&apos;ll flag
          it here.
        </Paragraph>
        <DateTimeField control={control} name="publishAt" label="Publish at" />
        {problem && <FormError message={problem} />}
        <Button fullWidth type="submit" isPending={formState.isSubmitting}>
          {({ isPending }) => (
            <>
              {isPending ? <Spinner color="current" size="sm" /> : <Clock aria-hidden />}
              Schedule publish
            </>
          )}
        </Button>
      </Form>
    </FormDialog>
  );
}
