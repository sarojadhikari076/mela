'use client';

import {
  Button,
  Form,
  Paragraph,
  SheetBody,
  SheetClose,
  SheetFooter,
  SheetHeader,
  SheetHeading,
  toast,
} from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, guestsControllerCreate, guestsControllerUpdate } from '@mela/api-client';
import { GUEST_MAX_QUANTITY, guestUpdateSchema, type GuestView } from '@mela/contracts';
import { FormTextField, Problem, SheetPanel } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { useResolver } from '../../lib/browser/use-resolver';
import { FormSelectField } from '../../shared/forms/form-select-field';
import { FormSwitch } from '../../shared/forms/form-switch';

const FORM_ID = 'guest-form';

const QUANTITIES = Array.from({ length: GUEST_MAX_QUANTITY }, (_, index) => index + 1);

const formSchema = z
  .object({
    ...guestUpdateSchema.shape,
    ticketTypeId: z.string().min(1, 'Choose a ticket'),
    quantity: z.string(),
    sendEmail: z.boolean(),
  })
  .refine(({ sendEmail, email }) => !sendEmail || email !== '', {
    path: ['email'],
    message: 'Enter an email to send the ticket to',
  });

type FormValues = z.input<typeof formSchema>;

const RESOLVER = zodResolver(formSchema);

export type GuestTicket = { id: string; name: string };

export type GuestDrawerProps = {
  organizationId: string;
  eventId: string;
  guest: GuestView | null;
  tickets: GuestTicket[];
  onClose: () => void;
  onSaved: () => void;
};

/**
 * Adds a guest, or changes one's name, email and note. A different ticket or number of tickets
 * is a new guest, so places given away always match tickets issued.
 */
export function GuestDrawer({
  organizationId,
  eventId,
  guest,
  tickets,
  onClose,
  onSaved,
}: GuestDrawerProps) {
  const t = useTranslations('guest.drawer');
  const tCommon = useTranslations('common');
  const sayProblem = useProblem();
  const [problem, setProblem] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<FormValues>({
    resolver: useResolver(RESOLVER),
    defaultValues: {
      firstName: guest?.firstName ?? '',
      lastName: guest?.lastName ?? '',
      email: guest?.email ?? '',
      note: guest?.note ?? '',
      ticketTypeId: guest?.ticketTypeId ?? tickets[0]?.id ?? '',
      quantity: String(guest?.quantity ?? 1),
      sendEmail: false,
    },
  });
  const title = guest
    ? t('editTitle', { name: `${guest.firstName} ${guest.lastName}`.trim() })
    : t('addTitle');

  const save = handleSubmit(async (values) => {
    setProblem(null);

    const path = { orgId: organizationId, eventId };
    const details = guestUpdateSchema.parse({
      firstName: values.firstName,
      lastName: values.lastName,
      email: values.email,
      note: values.note,
    });
    const result = await attempt(() =>
      guest
        ? guestsControllerUpdate({
            client: browserApi,
            path: { ...path, guestId: guest.id },
            headers: { 'If-Match': String(guest.version) },
            body: details,
          })
        : guestsControllerCreate({
            client: browserApi,
            path,
            body: {
              ...details,
              ticketTypeId: values.ticketTypeId,
              quantity: Number(values.quantity),
              sendEmail: values.sendEmail,
            },
          }),
    );

    if (!result.ok) {
      // Only an edit sends a version, so only an edit can conflict. Saying so beats the API's own
      // words, which a guest list's own test script promises.
      setProblem(result.status === 409 ? t('conflict') : sayProblem(result));
      return;
    }

    const name = `${details.firstName} ${details.lastName}`.trim();

    toast.success(guest ? t('saved', { name }) : t('added', { name }));
    onSaved();
  });

  return (
    <SheetPanel label={title} width="sm" onClose={onClose}>
      <SheetHeader>
        <SheetHeading>{title}</SheetHeading>
      </SheetHeader>
      <SheetBody>
        <Form className="flex flex-col gap-4" id={FORM_ID} onSubmit={(event) => void save(event)}>
          <FormTextField
            autoComplete="off"
            control={control}
            label={t('firstName')}
            name="firstName"
          />
          <FormTextField
            autoComplete="off"
            control={control}
            description={t('lastNameHint')}
            label={t('lastName')}
            isRequired={false}
            name="lastName"
          />
          <FormTextField
            autoComplete="off"
            control={control}
            description={t('emailHint')}
            label={t('email')}
            isRequired={false}
            name="email"
            type="email"
          />
          {guest ? (
            <Paragraph size="sm" className="text-muted">
              {t('fixedTickets', { count: guest.quantity, ticket: guest.ticketName })}
            </Paragraph>
          ) : (
            <>
              <FormSelectField
                control={control}
                description={t('ticketHint')}
                label={t('ticket')}
                name="ticketTypeId"
                options={tickets.map(({ id, name }) => ({ value: id, label: name }))}
              />
              <FormSelectField
                control={control}
                description={t('quantityHint')}
                label={t('quantity')}
                name="quantity"
                options={QUANTITIES.map((count) => ({
                  value: String(count),
                  label: t('ticketCount', { count }),
                }))}
              />
            </>
          )}
          <FormTextField
            control={control}
            description={t('noteHint')}
            label={t('note')}
            isRequired={false}
            multiline
            name="note"
          />
          {!guest && (
            <FormSwitch
              control={control}
              description={t('sendHint')}
              label={t('send')}
              name="sendEmail"
            />
          )}
        </Form>
      </SheetBody>
      <SheetFooter className="flex-col items-stretch">
        {/* Above the buttons, because a long form can scroll its top out of view (doc 04). */}
        {problem && <Problem message={problem} />}
        <div className="flex justify-end gap-2">
          {/* Through the sheet's own close, so Cancel animates out like every other way out. */}
          <SheetClose>
            <Button variant="tertiary">{tCommon('cancel')}</Button>
          </SheetClose>
          <Button form={FORM_ID} isPending={isSubmitting} type="submit">
            {guest ? t('save') : t('add')}
          </Button>
        </div>
      </SheetFooter>
    </SheetPanel>
  );
}
