import { zodResolver } from '@hookform/resolvers/zod';
import { GATE_NAME_MAX_LENGTH, type GateInput, type GateView } from '@mela/contracts';
import { FormGroup } from '@mela/native/ui/form-group';
import { Icon } from '@mela/native/ui/icon';
import { Button } from 'heroui-native';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

import { ChoicesField } from '../../shared/choices-field';
import { useDiscardGuard } from '../../shared/discard-guard';
import { FormField, Notice } from '../../shared/form-parts';

import type { Named } from './door-screen';

type GateWords = ReturnType<typeof useTranslations<'eventDoor.gateForm'>>;

/** The API's own rules for a gate (doc 08), in the account's words. */
const gateSchema = (t: GateWords) =>
  z.object({
    name: z
      .string()
      .trim()
      .min(1, t('nameNeeded'))
      .max(GATE_NAME_MAX_LENGTH, t('nameTooLong', { max: GATE_NAME_MAX_LENGTH })),
    ticketTypeIds: z.array(z.string()),
  });

export type GateFormProps = {
  /** The gate to change, or null to add one. */
  gate: GateView | null;
  tickets: readonly Named[];
  /** Null once saved, else why not. */
  onSave: (gate: GateInput) => Promise<string | null>;
  /** Asks first, then closes the gate; only for one that exists. */
  onClose: () => void;
  isBusy: boolean;
};

/**
 * A gate: its name, and the tickets it lets through, none meaning every ticket, as the dashboard's
 * drawer, as one group of rows with the tickets in a picker (decision 1080). An open gate can be closed from here: scanners stop offering it (decision 233).
 */
export function GateForm({ gate, tickets, onSave, onClose, isBusy }: GateFormProps) {
  const t = useTranslations('eventDoor.gateForm');
  const gates = useTranslations('eventDoor.gates');
  const schema = useMemo(() => gateSchema(t), [t]);
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: gate?.name ?? '', ticketTypeIds: gate?.ticketTypeIds ?? [] },
  });
  useDiscardGuard(formState);
  const save = handleSubmit(async (values) => {
    setProblem(null);
    setProblem(await onSave(values));
  });

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormGroup>
        <FormField
          autoFocus={gate === null}
          control={control}
          kind="familyName"
          label={t('name')}
          name="name"
          onReturn={{ send: () => void save() }}
        />
        {tickets.length > 0 && (
          <ChoicesField
            control={control}
            description={t('ticketsHint')}
            label={t('tickets')}
            name="ticketTypeIds"
            noneLabel={gates('everyTicket')}
            options={tickets.map(({ id, name }) => ({ value: id, label: name }))}
          />
        )}
      </FormGroup>
      <Button
        isDisabled={formState.isSubmitting || isBusy}
        onPress={() => {
          void save();
        }}
      >
        {gate ? t('save') : t('add')}
      </Button>
      {gate && (
        <Button isDisabled={isBusy} onPress={onClose} variant="danger-soft">
          <Icon name="close" size={16} tone="danger-soft-foreground" />
          <Button.Label>{t('close')}</Button.Label>
        </Button>
      )}
    </View>
  );
}
