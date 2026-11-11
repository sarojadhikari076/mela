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
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { FormSelectField } from '../../shared/forms/form-select-field';
import { FormSwitch } from '../../shared/forms/form-switch';

const FORM_ID = 'guest-form';

const CONFLICT = 'Someone else changed this guest. Close this and open it again.';

const QUANTITIES = Array.from({ length: GUEST_MAX_QUANTITY }, (_, index) => {
  const value = String(index + 1);

  return { value, label: index === 0 ? '1 ticket' : `${value} tickets` };
});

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
  const [problem, setProblem] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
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
  const title = guest ? `Edit ${`${guest.firstName} ${guest.lastName}`.trim()}` : 'Add a guest';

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
      setProblem(result.status === 409 ? CONFLICT : result.message);
      return;
    }

    const name = `${details.firstName} ${details.lastName}`.trim();

    toast.success(guest ? `${name} saved` : `${name} is on the list`);
    onSaved();
  });

  return (
    <SheetPanel label={title} width="sm" onClose={onClose}>
      <SheetHeader>
        <SheetHeading>{title}</SheetHeading>
      </SheetHeader>
      <SheetBody>
        <Form className="flex flex-col gap-4" id={FORM_ID} onSubmit={(event) => void save(event)}>
          <FormTextField autoComplete="off" control={control} label="First name" name="firstName" />
          <FormTextField
            autoComplete="off"
            control={control}
            description="Optional, for a stage name or one name only."
            label="Last name"
            isRequired={false}
            name="lastName"
          />
          <FormTextField
            autoComplete="off"
            control={control}
            description="Optional, unless the ticket is emailed."
            label="Email"
            isRequired={false}
            name="email"
            type="email"
          />
          {guest ? (
            <Paragraph size="sm" className="text-muted">
              {guest.quantity === 1 ? '1 ticket' : `${String(guest.quantity)} tickets`} for{' '}
              {guest.ticketName}. To change them, take this guest off and add them again.
            </Paragraph>
          ) : (
            <>
              <FormSelectField
                control={control}
                description="Any entry ticket, even one that isn't on sale."
                label="Ticket"
                name="ticketTypeId"
                options={tickets.map(({ id, name }) => ({ value: id, label: name }))}
              />
              <FormSelectField
                control={control}
                description="Each takes a place from the ticket's capacity."
                label="Tickets for this guest"
                name="quantity"
                options={QUANTITIES}
              />
            </>
          )}
          <FormTextField
            control={control}
            description="Only your team sees this, such as who they're with."
            label="Note"
            isRequired={false}
            multiline
            name="note"
          />
          {!guest && (
            <FormSwitch
              control={control}
              description="With the QR codes, a calendar file and a PDF."
              label="Email the tickets to the guest"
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
            <Button variant="tertiary">Cancel</Button>
          </SheetClose>
          <Button form={FORM_ID} isPending={isSubmitting} type="submit">
            {guest ? 'Save guest' : 'Add guest'}
          </Button>
        </div>
      </SheetFooter>
    </SheetPanel>
  );
}
