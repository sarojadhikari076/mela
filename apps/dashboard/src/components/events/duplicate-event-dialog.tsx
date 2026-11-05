'use client';

import { Copy } from '@gravity-ui/icons';
import { Button, Form, Paragraph, Spinner, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, eventLifecycleControllerDuplicate } from '@ticketpulse/api-client';
import { eventDuplicateSchema, type EventView } from '@ticketpulse/contracts';
import { FormTextField } from '@ticketpulse/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { suggestCopyName, suggestCopyStart } from '../../lib/event-copy';
import { wallClockToInstant } from '../../lib/event-times';
import { DateTimeField } from '../../shared/forms/date-time-field';
import { FormDialog } from '../../shared/forms/form-dialog';
import { FormError } from '../../shared/forms/form-error';

const formSchema = eventDuplicateSchema.extend({
  startsAt: z.string().min(1, 'Choose when the event starts'),
});

type FormValues = z.infer<typeof formSchema>;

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
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: suggestCopyName(event.name),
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
      setProblem(result.ok ? null : result.message);
      return;
    }

    toast.success(`${result.data.name} is ready as a draft`);
    onClose();
    router.push(`/events/${result.data.slug}`);
    router.refresh();
  }

  return (
    <FormDialog title="Duplicate event" onClose={onClose}>
      <Form
        className="flex flex-col gap-4 p-1"
        validationBehavior="aria"
        onSubmit={(submitEvent) => void handleSubmit(duplicate)(submitEvent)}
      >
        <Paragraph size="sm" className="text-muted">
          Your details, tickets, options, capacity and images come across as a new draft. Archived
          tickets stay behind, and sales start from zero.
        </Paragraph>
        <FormTextField control={control} name="name" label="Event name" />
        <DateTimeField
          control={control}
          name="startsAt"
          label="Starts"
          description="The end time and all ticket sales dates move by the same amount."
        />
        {problem && <FormError message={problem} />}
        <Button fullWidth type="submit" isPending={formState.isSubmitting}>
          {({ isPending }) => (
            <>
              {isPending ? <Spinner color="current" size="sm" /> : <Copy aria-hidden />}
              Duplicate event
            </>
          )}
        </Button>
      </Form>
    </FormDialog>
  );
}
