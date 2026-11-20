'use client';

import { Label, NumberField, Paragraph } from '@heroui/react';
import type { ScanResult } from '@mela/contracts';
import { ConfirmSheet } from '@mela/ui';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

/** A household's pass with room on it: its admission, and how many more it lets in. */
export type Room = {
  ticketId: string;
  scanId: string;
  name: string;
  inside: number;
  admits: number;
};

/**
 * Whether the door can add late arrivals to what it just showed (decision 930): a household's pass
 * already in with fewer than it admits, or one let in without being asked "how many?" because the
 * phone hadn't heard of it yet. Online only, as an undo is.
 */
export function roomOn(result: ScanResult, isOffline: boolean, wasCounted: boolean): Room | null {
  const { outcome, ticket, admission, firstAdmission } = result;
  const inside =
    outcome === 'ALREADY_ADMITTED' || (outcome === 'ADMITTED' && !wasCounted)
      ? (firstAdmission ?? admission)
      : null;

  if (isOffline || !ticket || !inside?.scanId || inside.people >= ticket.admits) {
    return null;
  }

  return {
    ticketId: ticket.id,
    scanId: inside.scanId,
    name: ticket.holderName,
    inside: inside.people,
    admits: ticket.admits,
  };
}

export type HowManySheetProps = {
  /** The household, as its pass names it. */
  name: string;
  admits: number;
  /** Already in on it: none on the first scan, some when adding late arrivals. */
  inside: number;
  isPending?: boolean;
  onConfirm: (people: number) => void;
  onClose: () => void;
};

/**
 * "How many?" for a household's pass (doc 22, P2c): the door counts who is at the gate, up to
 * what the pass admits less those already in, and lets them in on one scan. All of them by
 * default, as a household usually arrives together; the stepper is big enough for a thumb.
 */
export function HowManySheet({
  name,
  admits,
  inside,
  isPending = false,
  onConfirm,
  onClose,
}: HowManySheetProps) {
  const t = useTranslations('howMany');
  const room = admits - inside;
  const [people, setPeople] = useState(room);
  const isCounted = Number.isInteger(people) && people >= 1 && people <= room;

  return (
    <ConfirmSheet
      cancel={t('cancel')}
      confirm={t('letIn', { count: isCounted ? people : room })}
      isConfirmDisabled={!isCounted}
      isPending={isPending}
      status="accent"
      title={inside > 0 ? t('moreTitle') : t('title')}
      onClose={onClose}
      onConfirm={() => {
        onConfirm(people);
      }}
    >
      <Paragraph className="font-semibold">{name}</Paragraph>
      <Paragraph size="sm">
        {inside > 0 ? t('inside', { inside, admits }) : t('admits', { admits })}
      </Paragraph>
      <NumberField
        className="self-center"
        maxValue={room}
        minValue={1}
        value={people}
        onChange={setPeople}
      >
        <Label className="sr-only">{t('label')}</Label>
        <NumberField.Group className="h-16">
          <NumberField.DecrementButton className="w-16" />
          <NumberField.Input className="w-24 text-center text-3xl font-bold" />
          <NumberField.IncrementButton className="w-16" />
        </NumberField.Group>
      </NumberField>
    </ConfirmSheet>
  );
}
