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
import { attempt, doorControllerAssign } from '@mela/api-client';
import type { EventStaffList, EventStaffView } from '@mela/contracts';
import { Problem, SheetPanel } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import {
  FormMultiSelectField,
  type MultiSelectOption,
} from '../../shared/forms/form-multi-select-field';
import { FormSelectField } from '../../shared/forms/form-select-field';

const FORM_ID = 'staff-form';

/** Its one refusal is this form's own, so it is written in the reader's language here. */
const fieldsSchema = (chooseWho: string) =>
  z.object({
    userId: z.string().min(1, chooseWho),
    gateIds: z.array(z.string()),
  });

type Fields = z.infer<ReturnType<typeof fieldsSchema>>;

export type StaffDrawerProps = {
  organizationId: string;
  eventId: string;
  person: EventStaffView | null;
  candidates: EventStaffList['candidates'];
  gates: MultiSelectOption[];
  onClose: () => void;
  onSaved: () => void;
};

/** Puts an event manager on this event, or a door staff member at chosen gates or any. */
export function StaffDrawer({
  organizationId,
  eventId,
  person,
  candidates,
  gates,
  onClose,
  onSaved,
}: StaffDrawerProps) {
  const t = useTranslations('door.staffDrawer');
  const tCommon = useTranslations('common');
  const roles = useTranslations('roles');
  const sayProblem = useProblem();
  const [problem, setProblem] = useState<string | null>(null);
  const chooseWho = t('chooseWho');
  const resolver = useMemo(() => zodResolver(fieldsSchema(chooseWho)), [chooseWho]);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<Fields>({
    resolver,
    defaultValues: { userId: person?.userId ?? '', gateIds: person?.gateIds ?? [] },
  });

  const chosen = useWatch({ control, name: 'userId' });
  // Gates only limit door staff. Managers run the whole event.
  const isDoorStaff =
    (person ?? candidates.find(({ userId }) => userId === chosen))?.role !== 'event_manager';

  const save = handleSubmit(async ({ userId, gateIds }) => {
    setProblem(null);

    const result = await attempt(() =>
      doorControllerAssign({
        client: browserApi,
        path: { orgId: organizationId, eventId, userId },
        body: { gateIds: isDoorStaff ? gateIds : [] },
      }),
    );

    if (!result.ok) {
      setProblem(sayProblem(result));
      return;
    }

    toast.success(person ? t('gatesSaved') : t('added'));
    onSaved();
  });

  const title = person ? t('gatesFor', { name: person.name }) : t('addTitle');

  return (
    <SheetPanel label={title} width="sm" onClose={onClose}>
      <SheetHeader>
        <SheetHeading>{title}</SheetHeading>
      </SheetHeader>
      <SheetBody>
        <Form className="flex flex-col gap-4" id={FORM_ID} onSubmit={(event) => void save(event)}>
          {!person && (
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
          )}
          {gates.length > 0 && isDoorStaff && (
            <FormMultiSelectField
              control={control}
              description={t('gatesHint')}
              label={t('gates')}
              name="gateIds"
              options={gates}
              placeholder={t('anyGate')}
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
            {person ? tCommon('save') : t('addTitle')}
          </Button>
        </div>
      </SheetFooter>
    </SheetPanel>
  );
}
