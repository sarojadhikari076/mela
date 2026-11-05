'use client';

import {
  Button,
  DrawerBody,
  DrawerCloseTrigger,
  DrawerFooter,
  DrawerHeader,
  DrawerHeading,
  Form,
  toast,
} from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, doorControllerAssign } from '@ticketpulse/api-client';
import type { EventStaffList, EventStaffView } from '@ticketpulse/contracts';
import { ORGANIZATION_ROLE_LABELS } from '@ticketpulse/contracts';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { FormError } from '../../shared/forms/form-error';
import {
  FormMultiSelectField,
  type MultiSelectOption,
} from '../../shared/forms/form-multi-select-field';
import { FormSelectField } from '../../shared/forms/form-select-field';
import { SideDrawer } from '../../shared/side-drawer';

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
    <SideDrawer label={title} width="sm" onClose={onClose}>
      <DrawerCloseTrigger />
      <DrawerHeader>
        <DrawerHeading>{title}</DrawerHeading>
      </DrawerHeader>
      <DrawerBody>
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
          {problem && <FormError message={problem} />}
        </Form>
      </DrawerBody>
      <DrawerFooter>
        <Button variant="tertiary" onPress={onClose}>
          Cancel
        </Button>
        <Button form={FORM_ID} isPending={isSubmitting} type="submit">
          {person ? 'Save' : 'Add to this event'}
        </Button>
      </DrawerFooter>
    </SideDrawer>
  );
}
