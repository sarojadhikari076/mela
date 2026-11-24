import type { AllocationView, EventStaffList, SetAllocations } from '@mela/contracts';
import { FieldRow, FormGroup } from '@mela/native/ui/form-group';
import { Button, cn, useThemeColor } from 'heroui-native';
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { Notice } from '../../shared/form-parts';
import { SelectField } from '../../shared/select-field';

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

/**
 * One ticket's number for the seller, as a row of the group (decision 1080): the ticket's name at
 * the start, the number at the end, and under it what limits it: what they've sold, and what's left.
 */
function TicketLine({ ticket, value, sold, onChange }: TicketLineProps) {
  const t = useTranslations('allocations.form');
  const [placeholder, accent] = useThemeColor(['field-placeholder', 'accent']);
  const isInvalid = !WHOLE.test(value.trim());

  return (
    <FieldRow
      description={
        sold > 0
          ? t('fieldSoldHint', { sold, available: ticket.available })
          : t('fieldHint', { available: ticket.available })
      }
      label={ticket.name}
    >
      <TextInput
        accessibilityLabel={ticket.name}
        autoComplete="off"
        className={cn(
          'min-h-12 flex-1 py-3 text-right font-normal text-base',
          isInvalid ? 'text-danger' : 'text-foreground',
        )}
        keyboardType="number-pad"
        onChangeText={onChange}
        placeholder="0"
        placeholderTextColor={placeholder}
        selectionColor={accent}
        style={{ lineHeight: undefined }}
        value={value}
      />
    </FieldRow>
  );
}

/**
 * Sets several tickets aside for one seller in one save, which lands whole or not at all
 * (decisions 457 and 459), as the dashboard's drawer. Lowering a number hands places back to
 * everyone; a seller already holding some shows what they hold, to change rather than retype. The
 * seller is a picker and the tickets one group of number rows (decision 1080).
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
        <FormGroup footer={t('whoHint')}>
          <SelectField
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
            value={userId === '' ? null : userId}
          />
        </FormGroup>
      )}
      {userId !== '' && (
        <FormGroup footer={t('ticketsHint')} title={t('ticketsLabel')}>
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
        </FormGroup>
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
