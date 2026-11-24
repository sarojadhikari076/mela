'use client';

import { Button, Paragraph, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  attempt,
  organizationOrderTicketsControllerSendToAttendee,
  organizationOrderTicketsControllerUpdateAttendee,
} from '@mela/api-client';
import { ticketAttendeeSchema, type OrderDetail, type TicketAttendee } from '@mela/contracts';
import { Form, FormTextField, Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { useResolver } from '../../lib/browser/use-resolver';

type Ticket = OrderDetail['tickets'][number];

const RESOLVER = zodResolver(ticketAttendeeSchema);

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
  const t = useTranslations('orderForm');
  const tCommon = useTranslations('common');
  const sayProblem = useProblem();
  const [problem, setProblem] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<TicketAttendee>({
    resolver: useResolver(RESOLVER),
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
        setProblem(saved.status === 409 ? t('conflict') : sayProblem(saved));
        return;
      }

      if (andSend) {
        const sent = await attempt(() =>
          organizationOrderTicketsControllerSendToAttendee({ client: browserApi, path }),
        );

        if (!sent.ok) {
          setProblem(sayProblem(sent));
          return;
        }
      }

      toast.success(andSend ? t('ticketSent', { email: values.email }) : t('holderSaved'));
      onDone();
    });

  return (
    <Form className="flex flex-col gap-4" onSubmit={(event) => void save(false)(event)}>
      <Paragraph size="sm" className="text-muted">
        {t.rich('doorCode', {
          name: ticket.name,
          code: () => <span className="font-mono">{ticket.manualCode}</span>,
        })}
      </Paragraph>
      <FormTextField
        autoComplete="off"
        control={control}
        description={t('holderNameHint')}
        isRequired={false}
        label={t('name')}
        name="name"
      />
      <FormTextField
        autoComplete="off"
        control={control}
        description={t('holderEmailHint')}
        isRequired={false}
        label={t('email')}
        name="email"
        type="email"
      />
      {problem && <Problem message={problem} />}
      <div className="flex flex-wrap gap-2">
        <Button isPending={isSubmitting} type="submit">
          {tCommon('save')}
        </Button>
        <Button isPending={isSubmitting} variant="secondary" onPress={() => void save(true)()}>
          {t('saveAndEmail')}
        </Button>
        <Button variant="tertiary" onPress={onBack}>
          {tCommon('back')}
        </Button>
      </div>
    </Form>
  );
}
