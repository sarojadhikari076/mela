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
import { ORGANIZATION_ROLE_LABELS } from '@mela/contracts';
import { Problem, SheetPanel } from '@mela/ui';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import {
  FormMultiSelectField,
  type MultiSelectOption,
} from '../../shared/forms/form-multi-select-field';
import { FormSelectField } from '../../shared/forms/form-select-field';

const FORM_ID = 'staff-form';

const fieldsSchema = z.object({
  userId: z.string().min(1, 'Choose who'),
  gateIds: z.array(z.string()),
});

type Fields = z.infer<typeof fieldsSchema>;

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
  const [problem, setProblem] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<Fields>({
    resolver: zodResolver(fieldsSchema),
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
      setProblem(result.message);
      return;
    }

    toast.success(person ? 'Gates saved' : 'Added to this event');
    onSaved();
  });

  const title = person ? `Gates for ${person.name}` : 'Add to this event';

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
              description="Invite someone as an event manager or door staff in Team to see them here."
              label="Who"
              name="userId"
              options={candidates.map(({ userId, name, email, role }) => ({
                value: userId,
                label: `${name} (${email}), ${ORGANIZATION_ROLE_LABELS[role]}`,
              }))}
            />
          )}
          {gates.length > 0 && isDoorStaff && (
            <FormMultiSelectField
              control={control}
              description="Leave this empty to let them scan at any gate."
              label="Gates"
              name="gateIds"
              options={gates}
              placeholder="Any gate"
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
            {person ? 'Save' : 'Add to this event'}
          </Button>
        </div>
      </SheetFooter>
    </SheetPanel>
  );
}
