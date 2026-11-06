'use client';

import { Button, Input, Label, Paragraph, TextField } from '@heroui/react';
import { formatTime } from '@ticketpulse/i18n';
import { useState } from 'react';

import { liveAdmission, searchTickets, type DoorState } from '../lib/door-state';

const MIN_SEARCH_LENGTH = 2;

export type GuestSearchProps = {
  state: DoorState;
  timeZone: string;
  isBusy: boolean;
  onAdmit: (ticketId: string) => void;
  onUndo: (ticketId: string) => void;
};

/**
 * Searches what's on the phone, so it works with no signal. Letting someone in goes through the
 * same scan as the camera. Undo needs signal, because other doors need to hear about it.
 */
export function GuestSearch({ state, timeZone, isBusy, onAdmit, onUndo }: GuestSearchProps) {
  const [query, setQuery] = useState('');
  const found = query.trim().length < MIN_SEARCH_LENGTH ? null : searchTickets(state, query);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
      <TextField fullWidth value={query} onChange={setQuery}>
        <Label>Name, door code or order code</Label>
        <Input autoComplete="off" />
      </TextField>
      {found === null ? (
        <Paragraph size="sm" className="text-neutral-400">
          Type at least two letters. This searches the list on this phone, so it works without
          signal.
        </Paragraph>
      ) : found.length === 0 ? (
        <Paragraph className="text-neutral-300">Nobody matches that on this event.</Paragraph>
      ) : (
        <ul className="flex flex-col gap-3">
          {found.map((ticket) => {
            const local = state.recent[ticket.id];
            const known = liveAdmission(state, ticket.id);
            const admittedAt = local?.at ?? known?.at;
            const byName = local?.byName ?? known?.byName;

            return (
              <li
                key={ticket.id}
                className="flex items-center justify-between gap-3 rounded-xl bg-neutral-900 p-4"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-lg font-semibold">{ticket.holderName}</span>
                  <span className="truncate text-sm text-neutral-300">
                    {ticket.ticketName}
                    {ticket.choices.length > 0 && `, ${ticket.choices.join(', ')}`}
                  </span>
                  <span className="font-mono text-xs text-neutral-300">
                    {ticket.manualCode} · {ticket.orderCode}
                  </span>
                  {ticket.holderName !== ticket.buyerName && (
                    <span className="truncate text-xs text-neutral-300">
                      Booked by {ticket.buyerName}
                    </span>
                  )}
                  {admittedAt && (
                    <span className="text-sm font-medium text-amber-300">
                      In at {formatTime(admittedAt, { timeZone })}, by {byName}
                    </span>
                  )}
                </span>
                {ticket.status !== 'VALID' ? (
                  <span className="shrink-0 font-semibold text-red-300">Cancelled</span>
                ) : admittedAt ? (
                  <Button
                    isDisabled={isBusy}
                    size="lg"
                    variant="secondary"
                    onPress={() => {
                      onUndo(ticket.id);
                    }}
                  >
                    Undo
                  </Button>
                ) : (
                  <Button
                    isDisabled={isBusy}
                    size="lg"
                    onPress={() => {
                      onAdmit(ticket.id);
                    }}
                  >
                    Let in
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
