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
import { attempt, doorControllerCreateGate, doorControllerUpdateGate } from '@mela/api-client';
import { gateInputSchema, type GateInput, type GateView } from '@mela/contracts';
import { FormTextField, Problem, SheetPanel } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { useResolver } from '../../lib/browser/use-resolver';
import {
  FormMultiSelectField,
  type MultiSelectOption,
} from '../../shared/forms/form-multi-select-field';

const FORM_ID = 'gate-form';

const RESOLVER = zodResolver(gateInputSchema);

export type GateDrawerProps = {
  organizationId: string;
  eventId: string;
  gate: GateView | null;
  tickets: MultiSelectOption[];
  onClose: () => void;
  onSaved: () => void;
};

/** Adds a gate, or changes one. Leaving tickets empty lets every ticket through it. */
export function GateDrawer({
  organizationId,
  eventId,
  gate,
  tickets,
  onClose,
  onSaved,
}: GateDrawerProps) {
  const t = useTranslations('door.gateDrawer');
  const tCommon = useTranslations('common');
  const sayProblem = useProblem();
  const [problem, setProblem] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<GateInput>({
    resolver: useResolver(RESOLVER),
    defaultValues: { name: gate?.name ?? '', ticketTypeIds: gate?.ticketTypeIds ?? [] },
  });

  const save = handleSubmit(async (body) => {
    setProblem(null);

    const path = { orgId: organizationId, eventId };
    const result = await attempt(() =>
      gate
        ? doorControllerUpdateGate({ client: browserApi, path: { ...path, gateId: gate.id }, body })
        : doorControllerCreateGate({ client: browserApi, path, body }),
    );

    if (!result.ok) {
      setProblem(sayProblem(result));
      return;
    }

    toast.success(gate ? t('saved', { name: body.name }) : t('added', { name: body.name }));
    onSaved();
  });

  const title = gate ? t('editTitle', { name: gate.name }) : t('addTitle');

  return (
    <SheetPanel label={title} width="sm" onClose={onClose}>
      <SheetHeader>
        <SheetHeading>{title}</SheetHeading>
      </SheetHeader>
      <SheetBody>
        <Form className="flex flex-col gap-4" id={FORM_ID} onSubmit={(event) => void save(event)}>
          <FormTextField autoComplete="off" control={control} label={t('name')} name="name" />
          <FormMultiSelectField
            control={control}
            description={t('ticketsHint')}
            label={t('tickets')}
            name="ticketTypeIds"
            options={tickets}
            placeholder={t('everyTicket')}
          />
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
            {gate ? t('save') : t('add')}
          </Button>
        </div>
      </SheetFooter>
    </SheetPanel>
  );
}
