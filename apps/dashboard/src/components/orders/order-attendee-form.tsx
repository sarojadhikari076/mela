'use client';

import { Button, Form, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  attempt,
  organizationOrderTicketsControllerSendToAttendee,
  organizationOrderTicketsControllerUpdateAttendee,
} from '@ticketpulse/api-client';
import {
  ticketAttendeeSchema,
  type OrderDetail,
  type TicketAttendee,
} from '@ticketpulse/contracts';
import { FormTextField } from '@ticketpulse/ui';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';
import { FormError } from '../../shared/forms/form-error';

type Ticket = OrderDetail['tickets'][number];

const CONFLICT = 'Someone else changed this order. Close this and open it again.';

export type OrderAttendeeFormProps = {
  organizationId: string;
  order: OrderDetail;
  ticket: Ticket;
  onDone: () => void;
  onBack: () => void;
};

/** Who one ticket is for. A blank name goes back to the buyer. */
export function OrderAttendeeForm({
  organizationId,
  order,
  ticket,
  onDone,
  onBack,
}: OrderAttendeeFormProps) {
  const [problem, setProblem] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<TicketAttendee>({
    resolver: zodResolver(ticketAttendeeSchema),
    defaultValues: { name: ticket.attendeeName, email: ticket.attendeeEmail },
  });
  const path = { orgId: organizationId, orderId: order.id, ticketId: ticket.id };

  const save = (andSend: boolean) =>
    handleSubmit(async (values) => {
      setProblem(null);

      const saved = await attempt(() =>
        organizationOrderTicketsControllerUpdateAttendee({
          client: browserApi,
          path,
          headers: { 'If-Match': String(order.version) },
          body: values,
        }),
      );

      if (!saved.ok) {
        // Out of date since this opened, so saving would write over whoever got there first.
        setProblem(saved.status === 409 ? CONFLICT : saved.message);
        return;
      }

      if (andSend) {
        const sent = await attempt(() =>
          organizationOrderTicketsControllerSendToAttendee({ client: browserApi, path }),
        );

        if (!sent.ok) {
          setProblem(sent.message);
          return;
        }
      }

      toast.success(andSend ? `Ticket on its way to ${values.email}` : 'Ticket holder saved');
      onDone();
    });

  return (
    <Form className="flex flex-col gap-4" onSubmit={(event) => void save(false)(event)}>
      <p className="text-sm text-muted">
        {ticket.name}, door code <span className="font-mono">{ticket.manualCode}</span>
      </p>
      <FormTextField
        autoComplete="off"
        control={control}
        description="Leave empty if it’s the buyer’s."
        isRequired={false}
        label="Name"
        name="name"
      />
      <FormTextField
        autoComplete="off"
        control={control}
        description="Sending again leaves earlier emails working."
        isRequired={false}
        label="Email"
        name="email"
        type="email"
      />
      {problem && <FormError message={problem} />}
      <div className="flex flex-wrap gap-2">
        <Button isPending={isSubmitting} type="submit">
          Save
        </Button>
        <Button isPending={isSubmitting} variant="secondary" onPress={() => void save(true)()}>
          Save and email ticket
        </Button>
        <Button variant="tertiary" onPress={onBack}>
          Back
        </Button>
      </div>
    </Form>
  );
}
