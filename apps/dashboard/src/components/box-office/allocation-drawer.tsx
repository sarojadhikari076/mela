'use client';

import {
  Button,
  Form,
  SheetBody,
  SheetClose,
  SheetFooter,
  SheetHeader,
  SheetHeading,
  toast,
} from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, boxOfficeControllerSetAllocation } from '@mela/api-client';
import type { AllocationView, EventStaffList } from '@mela/contracts';
import { FormTextField, Problem, SheetPanel } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { FormSelectField } from '../../shared/forms/form-select-field';

const FORM_ID = 'allocation-form';

type FieldWords = { chooseWho: string; chooseTicket: string; wholeNumber: string };

/** Its refusals are this form's own, so they are written in the reader's language here. */
const fieldsSchema = ({ chooseWho, chooseTicket, wholeNumber }: FieldWords) =>
  z.object({
    userId: z.string().min(1, chooseWho),
    ticketTypeId: z.string().min(1, chooseTicket),
    quantity: z
      .string()
      .trim()
      .regex(/^\d{1,6}$/, wholeNumber),
  });

type Fields = z.infer<ReturnType<typeof fieldsSchema>>;

/** The form's resolver, in the reader's language. */
function useFieldsResolver() {
  const t = useTranslations('boxOffice.drawer');

  return useMemo(
    () =>
      zodResolver(
        fieldsSchema({
          chooseWho: t('chooseWho'),
          chooseTicket: t('chooseTicket'),
          wholeNumber: t('wholeNumber'),
        }),
      ),
    [t],
  );
}

export type AllocationDrawerProps = {
  organizationId: string;
  eventId: string;
  /** The allocation being changed, or null to set some aside for someone new. */
  allocation: AllocationView | null;
  candidates: EventStaffList['candidates'];
  tickets: { value: string; label: string }[];
  onClose: () => void;
  onSaved: () => void;
};

/**
 * Sets tickets aside for a seller, or changes how many (decision 457). Lowering it hands places
 * back to everyone; the API refuses going below what was sold, or above what is left.
 */
export function AllocationDrawer({
  organizationId,
  eventId,
  allocation,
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
  const resolver = useFieldsResolver();
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<Fields>({
    resolver,
    defaultValues: {
      userId: allocation?.userId ?? '',
      ticketTypeId: allocation?.ticketTypeId ?? '',
      quantity: allocation ? String(allocation.quantity) : '',
    },
  });

  const save = handleSubmit(async ({ userId, ticketTypeId, quantity }) => {
    setProblem(null);

    const result = await attempt(() =>
      boxOfficeControllerSetAllocation({
        client: browserApi,
        path: { orgId: organizationId, eventId },
        body: { userId, ticketTypeId, quantity: Number(quantity) },
      }),
    );

    if (!result.ok) {
      setProblem(sayProblem(result));
      return;
    }

    toast.success(t('saved'));
    onSaved();
  });

  const title = allocation
    ? t('changeTitle', { name: allocation.sellerName, ticket: allocation.ticketName })
    : t('addTitle');

  return (
    <SheetPanel label={title} width="sm" onClose={onClose}>
      <SheetHeader>
        <SheetHeading>{title}</SheetHeading>
      </SheetHeader>
      <SheetBody>
        <Form className="flex flex-col gap-4" id={FORM_ID} onSubmit={(event) => void save(event)}>
          {!allocation && (
            <>
              <FormSelectField
                control={control}
                description={t('whoHint')}
                label={t('who')}
                name="userId"
                options={candidates.map(({ userId, name, email, role }) => ({
                  value: userId,
                  label: t('candidate', { name, email, role: roles(role) }),
                }))}
              />
              <FormSelectField
                control={control}
                label={t('ticket')}
                name="ticketTypeId"
                options={tickets}
              />
            </>
          )}
          <FormTextField
            control={control}
            description={
              allocation ? t('quantityHint', { sold: allocation.sold }) : t('newQuantityHint')
            }
            label={t('quantity')}
            name="quantity"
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
            {allocation ? tCommon('save') : t('addTitle')}
          </Button>
        </div>
      </SheetFooter>
    </SheetPanel>
  );
}
