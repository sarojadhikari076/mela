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
import {
  attempt,
  doorControllerCreateGate,
  doorControllerUpdateGate,
} from '@ticketpulse/api-client';
import { gateInputSchema, type GateInput, type GateView } from '@ticketpulse/contracts';
import { FormTextField } from '@ticketpulse/ui';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';
import { FormError } from '../../shared/forms/form-error';
import {
  FormMultiSelectField,
  type MultiSelectOption,
} from '../../shared/forms/form-multi-select-field';
import { SideDrawer } from '../../shared/side-drawer';

const FORM_ID = 'gate-form';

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
  const [problem, setProblem] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<GateInput>({
    resolver: zodResolver(gateInputSchema),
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
      setProblem(result.message);
      return;
    }

    toast.success(gate ? `${body.name} saved` : `${body.name} added`);
    onSaved();
  });

  return (
    <SideDrawer label={gate ? `Edit ${gate.name}` : 'Add a gate'} width="sm" onClose={onClose}>
      <DrawerCloseTrigger />
      <DrawerHeader>
        <DrawerHeading>{gate ? `Edit ${gate.name}` : 'Add a gate'}</DrawerHeading>
      </DrawerHeader>
      <DrawerBody>
        <Form className="flex flex-col gap-4" id={FORM_ID} onSubmit={(event) => void save(event)}>
          <FormTextField autoComplete="off" control={control} label="Name" name="name" />
          <FormMultiSelectField
            control={control}
            description="Leave this empty to let every ticket in here."
            label="Tickets that use this gate"
            name="ticketTypeIds"
            options={tickets}
            placeholder="Every ticket"
          />
          {problem && <FormError message={problem} />}
        </Form>
      </DrawerBody>
      <DrawerFooter>
        <Button variant="tertiary" onPress={onClose}>
          Cancel
        </Button>
        <Button form={FORM_ID} isPending={isSubmitting} type="submit">
          {gate ? 'Save gate' : 'Add gate'}
        </Button>
      </DrawerFooter>
    </SideDrawer>
  );
}
