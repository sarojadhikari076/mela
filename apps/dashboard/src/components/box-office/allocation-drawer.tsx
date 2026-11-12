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
import { attempt, boxOfficeControllerSetAllocations } from '@mela/api-client';
import type { AllocationView, EventStaffList } from '@mela/contracts';
import { FormTextField, Problem, SheetPanel } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { useForm, useWatch, type Control } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { FormSelectField } from '../../shared/forms/form-select-field';

const FORM_ID = 'allocation-form';

/** A ticket that can be set aside, and how many more of it are on sale. */
export type AllocationTicket = { value: string; label: string; available: number };

type FieldWords = { chooseWho: string; wholeNumber: string };

/** Its refusals are this form's own, so they are written in the reader's language here. */
const fieldsSchema = ({ chooseWho, wholeNumber }: FieldWords) =>
  z.object({
    userId: z.string().min(1, chooseWho),
    /** One per ticket, in the tickets' order; empty sets none aside. */
    quantities: z.array(
      z
        .string()
        .trim()
        .regex(/^\d{0,6}$/, wholeNumber),
    ),
  });

type Fields = z.infer<ReturnType<typeof fieldsSchema>>;

/** What each ticket has for a seller, by ticket, from the event's allocations. */
function heldBy(allocations: readonly AllocationView[], userId: string) {
  return new Map(
    allocations
      .filter((allocation) => allocation.userId === userId)
      .map((allocation) => [allocation.ticketTypeId, allocation]),
  );
}

/** The fields as a seller's allocations fill them: a number where they have some, else empty. */
function quantitiesFor(
  tickets: readonly AllocationTicket[],
  held: ReadonlyMap<string, AllocationView>,
): string[] {
  return tickets.map(({ value }) => {
    const quantity = held.get(value)?.quantity ?? 0;

    return quantity === 0 ? '' : String(quantity);
  });
}

/** Only the tickets whose number changed, so a save says exactly what it changes. */
function changesOf(
  tickets: readonly AllocationTicket[],
  held: ReadonlyMap<string, AllocationView>,
  quantities: readonly string[],
) {
  return tickets.flatMap(({ value }, index) => {
    const typed = quantities[index] ?? '';
    const quantity = typed === '' ? 0 : Number(typed);

    return quantity === (held.get(value)?.quantity ?? 0) ? [] : [{ ticketTypeId: value, quantity }];
  });
}

export type AllocationDrawerProps = {
  organizationId: string;
  eventId: string;
  /** The seller whose tickets are changed, or null to choose one. */
  seller: { userId: string; name: string } | null;
  /** Everything set aside at this event, to fill in what the seller already has. */
  allocations: AllocationView[];
  candidates: EventStaffList['candidates'];
  tickets: AllocationTicket[];
  onClose: () => void;
  onSaved: () => void;
};

/**
 * Sets several tickets aside for one seller in one save, which lands whole or not at all
 * (decisions 457 and 459). Lowering a number hands places back to everyone; the API refuses going
 * below what was sold, or above what is left.
 */
export function AllocationDrawer({
  organizationId,
  eventId,
  seller,
  allocations,
  candidates,
  tickets,
  onClose,
  onSaved,
}: AllocationDrawerProps) {
  const t = useTranslations('boxOffice.drawer');
  const tCommon = useTranslations('common');
  const roles = useTranslations('roles');
  const sayProblem = useProblem();
  const [problem, setProblem] = useState<string | null>(null);
  const resolver = useMemo(
    () => zodResolver(fieldsSchema({ chooseWho: t('chooseWho'), wholeNumber: t('wholeNumber') })),
    [t],
  );
  const firstUserId = seller?.userId ?? '';
  const {
    control,
    handleSubmit,
    setValue,
    formState: { isSubmitting },
  } = useForm<Fields>({
    resolver,
    defaultValues: {
      userId: firstUserId,
      quantities: quantitiesFor(tickets, heldBy(allocations, firstUserId)),
    },
  });
  const userId = useWatch({ control, name: 'userId' });

  const save = handleSubmit(async ({ userId: chosen, quantities }) => {
    setProblem(null);

    const items = changesOf(tickets, heldBy(allocations, chosen), quantities);

    if (items.length === 0) {
      setProblem(t('nothingChanged'));
      return;
    }

    const result = await attempt(() =>
      boxOfficeControllerSetAllocations({
        client: browserApi,
        path: { orgId: organizationId, eventId },
        body: { userId: chosen, items },
      }),
    );

    if (!result.ok) {
      setProblem(sayProblem(result));
      return;
    }

    toast.success(t('saved'));
    onSaved();
  });

  const title = seller ? t('changeTitle', { name: seller.name }) : t('addTitle');

  return (
    <SheetPanel label={title} width="sm" onClose={onClose}>
      <SheetHeader>
        <SheetHeading>{title}</SheetHeading>
      </SheetHeader>
      <SheetBody>
        <Form className="flex flex-col gap-5" id={FORM_ID} onSubmit={(event) => void save(event)}>
          {!seller && (
            <FormSelectField
              control={control}
              description={t('whoHint')}
              label={t('who')}
              name="userId"
              // Someone who already has tickets shows what they have, to change rather than retype.
              onValueChange={(chosen) => {
                setValue('quantities', quantitiesFor(tickets, heldBy(allocations, chosen)));
              }}
              options={candidates.map(({ userId: value, name, email, role }) => ({
                value,
                label: t('candidate', { name, email, role: roles(role) }),
              }))}
            />
          )}
          <TicketQuantities
            control={control}
            held={heldBy(allocations, userId)}
            tickets={tickets}
          />
        </Form>
      </SheetBody>
      <SheetFooter className="flex-col items-stretch">
        {problem && <Problem message={problem} />}
        <div className="flex justify-end gap-2">
          <SheetClose>
            <Button variant="tertiary">{tCommon('cancel')}</Button>
          </SheetClose>
          <Button form={FORM_ID} isPending={isSubmitting} type="submit">
            {seller ? tCommon('save') : t('addTitle')}
          </Button>
        </div>
      </SheetFooter>
    </SheetPanel>
  );
}

type TicketQuantitiesProps = {
  control: Control<Fields>;
  held: ReadonlyMap<string, AllocationView>;
  tickets: readonly AllocationTicket[];
};

/** A number for each ticket, each saying what limits it: what was sold, and what is left. */
function TicketQuantities({ control, held, tickets }: TicketQuantitiesProps) {
  const t = useTranslations('boxOffice.drawer');

  if (tickets.length === 0) {
    return <Paragraph className="text-muted">{t('noTickets')}</Paragraph>;
  }

  return (
    <fieldset className="flex flex-col gap-4">
      <legend className="mb-1 flex flex-col gap-0.5">
        <span className="font-medium">{t('ticketsLabel')}</span>
        <span className="text-sm text-muted">{t('ticketsHint')}</span>
      </legend>
      {tickets.map(({ value, label, available }, index) => {
        const sold = held.get(value)?.sold ?? 0;

        return (
          <FormTextField
            key={value}
            control={control}
            description={
              sold > 0 ? t('fieldSoldHint', { sold, available }) : t('fieldHint', { available })
            }
            inputMode="numeric"
            isRequired={false}
            label={label}
            name={`quantities.${index}`}
          />
        );
      })}
    </fieldset>
  );
}
