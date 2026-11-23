import type { AllocationView, EventStaffList, SetAllocations } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { Button, Description, Input, Label, TextField } from 'heroui-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';
import { Notice } from '../../shared/form-parts';

import { changesOf, type AllocationTicket } from './holdings';

type Candidate = EventStaffList['candidates'][number];

/** A count typed in the field: digits only, empty meaning none. */
const WHOLE = /^\d{0,6}$/;

/** Each ticket's field as a seller's allocations fill it: what they hold, else empty. */
function quantitiesFor(held: readonly AllocationView[]): Record<string, string> {
  return Object.fromEntries(
    held.map(({ ticketTypeId, quantity }) => [
      ticketTypeId,
      quantity === 0 ? '' : String(quantity),
    ]),
  );
}

export type AllocationFormProps = {
  /** The seller whose tickets change, or null to choose one. */
  seller: { userId: string; name: string } | null;
  /** Everything set aside at this event, to fill in what a seller already holds. */
  allocations: readonly AllocationView[];
  candidates: readonly Candidate[];
  tickets: readonly AllocationTicket[];
  /** Null once saved, else why not. */
  onSave: (body: SetAllocations) => Promise<string | null>;
};

type TicketLineProps = {
  ticket: AllocationTicket;
  value: string;
  sold: number;
  onChange: (value: string) => void;
};

/** One ticket's number for the seller, saying what limits it: what they've sold, and what's left. */
function TicketLine({ ticket, value, sold, onChange }: TicketLineProps) {
  const t = useTranslations('allocations.form');

  return (
    <TextField isInvalid={!WHOLE.test(value.trim())}>
      <Label>{ticket.name}</Label>
      <Input
        accessibilityLabel={ticket.name}
        autoComplete="off"
        keyboardType="number-pad"
        onChangeText={onChange}
        placeholder="0"
        value={value}
      />
      <Description>
        {sold > 0
          ? t('fieldSoldHint', { sold, available: ticket.available })
          : t('fieldHint', { available: ticket.available })}
      </Description>
    </TextField>
  );
}

/**
 * Sets several tickets aside for one seller in one save, which lands whole or not at all
 * (decisions 457 and 459), as the dashboard's drawer. Lowering a number hands places back to
 * everyone; a seller already holding some shows what they hold, to change rather than retype.
 */
export function AllocationForm({
  seller,
  allocations,
  candidates,
  tickets,
  onSave,
}: AllocationFormProps) {
  const t = useTranslations('allocations.form');
  const [userId, setUserId] = useState(seller?.userId ?? '');
  const held = allocations.filter((allocation) => allocation.userId === userId);
  const [quantities, setQuantities] = useState(() => quantitiesFor(held));
  const [problem, setProblem] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const save = async () => {
    if (userId === '') {
      setProblem(t('chooseWho'));
      return;
    }

    const typed = Object.values(quantities).map((value) => value.trim());

    if (!typed.every((value) => WHOLE.test(value))) {
      setProblem(t('wholeNumber'));
      return;
    }

    const items = changesOf(
      tickets,
      held,
      Object.fromEntries(
        Object.entries(quantities).map(([id, value]) => [id, Number(value.trim() || 0)]),
      ),
    );

    if (items.length === 0) {
      setProblem(t('nothingChanged'));
      return;
    }

    setProblem(null);
    setIsSaving(true);
    setProblem(await onSave({ userId, items }));
    setIsSaving(false);
  };

  if (tickets.length === 0) {
    return <Notice status="warning" title={t('noTickets')} />;
  }

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      {seller === null && (
        <View className="gap-1">
          <Choice
            isLabelShown
            isOpenEnded
            label={t('who')}
            onChange={(chosen) => {
              setUserId(chosen);
              setQuantities(
                quantitiesFor(allocations.filter((allocation) => allocation.userId === chosen)),
              );
            }}
            options={candidates.map((candidate) => ({
              value: candidate.userId,
              label: candidate.name,
            }))}
            value={userId}
          />
          <Text className="text-sm text-muted">{t('whoHint')}</Text>
        </View>
      )}
      {userId !== '' && (
        <View className="gap-4">
          <View className="gap-0.5">
            <Text className="text-base font-semibold text-foreground">{t('ticketsLabel')}</Text>
            <Text className="text-sm text-muted">{t('ticketsHint')}</Text>
          </View>
          {tickets.map((ticket) => (
            <TicketLine
              key={ticket.id}
              onChange={(value) => {
                setQuantities((before) => ({ ...before, [ticket.id]: value }));
              }}
              sold={held.find(({ ticketTypeId }) => ticketTypeId === ticket.id)?.sold ?? 0}
              ticket={ticket}
              value={quantities[ticket.id] ?? ''}
            />
          ))}
        </View>
      )}
      <Button
        isDisabled={isSaving || userId === ''}
        onPress={() => {
          void save();
        }}
      >
        {seller ? t('save') : t('add')}
      </Button>
    </View>
  );
}
