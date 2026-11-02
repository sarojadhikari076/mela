'use client';

import { Copy } from '@gravity-ui/icons';
import { Button, Form, Paragraph, Spinner, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { eventLifecycleControllerDuplicate } from '@ticketpulse/api-client';
import { eventDuplicateSchema, type EventView } from '@ticketpulse/contracts';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser-api';
import { suggestCopyName, suggestCopyStart } from '../../lib/event-copy';
import { wallClockToInstant } from '../../lib/event-times';
import { DateTimeField } from '../date-time-field';
import { FormError } from '../form-error';
import { FormTextField } from '../form-text-field';
import { FormDialog } from '../tickets/form-dialog';

const UNREACHABLE = "We couldn't reach the server. Nothing has been copied.";

const formSchema = eventDuplicateSchema.extend({
  startsAt: z.string().min(1, 'Choose when the event starts'),
});

type FormValues = z.infer<typeof formSchema>;

export function DuplicateEventDialog({
  organizationId,
  event,
  onClose,
}: {
  organizationId: string;
  event: EventView;
  onClose: () => void;
}) {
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

    try {
      const { data, error } = await eventLifecycleControllerDuplicate({
        client: browserApi,
        path: { orgId: organizationId, eventId: event.id },
        body: { name, startsAt: wallClockToInstant(startsAt, event.timezone) },
      });

      if (!data) {
        setProblem((error as { title?: string } | undefined)?.title ?? UNREACHABLE);
        return;
      }

      toast.success(`${data.name} is ready as a draft`);
      onClose();
      router.push(`/events/${data.id}`);
      router.refresh();
    } catch {
      setProblem(UNREACHABLE);
    }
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
