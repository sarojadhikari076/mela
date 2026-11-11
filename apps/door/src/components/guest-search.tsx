'use client';

import { Button, Input, Label, Paragraph, TextField } from '@heroui/react';
import { languageOf } from '@mela/contracts';
import { formatTimeIn } from '@mela/i18n';
import { useState } from 'react';
import { useLocale, useTranslations } from 'use-intl';

import { liveAdmission, searchTickets, type DoorState } from '../lib/door-state';

const MIN_SEARCH_LENGTH = 2;

/** When a ticket got in and who let it in: this phone's own scans first, then what the manifest knows. */
function admissionOf(state: DoorState, ticketId: string) {
  const local = state.recent[ticketId];
  const known = liveAdmission(state, ticketId);

  return { admittedAt: local?.at ?? known?.at, byName: local?.byName ?? known?.byName ?? '' };
}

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
  const t = useTranslations('search');
  const language = languageOf(useLocale());
  const [query, setQuery] = useState('');
  const found = query.trim().length < MIN_SEARCH_LENGTH ? null : searchTickets(state, query);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
      <TextField fullWidth value={query} onChange={setQuery}>
        <Label>{t('label')}</Label>
        <Input autoComplete="off" />
      </TextField>
      {found === null ? (
        <Paragraph size="sm" className="text-muted">
          {t('hint')}
        </Paragraph>
      ) : found.length === 0 ? (
        <Paragraph className="text-muted">{t('none')}</Paragraph>
      ) : (
        <ul className="flex flex-col gap-3">
          {found.map((ticket) => {
            const { admittedAt, byName } = admissionOf(state, ticket.id);

            return (
              <li
                key={ticket.id}
                className="flex items-center justify-between gap-3 rounded-xl bg-surface p-4"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-lg font-semibold">{ticket.holderName}</span>
                  <span className="truncate text-sm text-muted">
                    {ticket.ticketName}
                    {ticket.choices.length > 0 && `, ${ticket.choices.join(', ')}`}
                  </span>
                  <span className="font-mono text-xs text-muted">
                    {ticket.manualCode} · {ticket.orderCode}
                  </span>
                  {ticket.holderName !== ticket.buyerName && (
                    <span className="truncate text-xs text-muted">
                      {t('bookedBy', { name: ticket.buyerName })}
                    </span>
                  )}
                  {admittedAt && (
                    <span className="text-sm font-medium text-warning">
                      {t('inAt', {
                        time: formatTimeIn(admittedAt, { timeZone, language }),
                        name: byName,
                      })}
                    </span>
                  )}
                </span>
                {ticket.status !== 'VALID' ? (
                  <span className="shrink-0 font-semibold text-danger">{t('cancelled')}</span>
                ) : admittedAt ? (
                  <Button
                    isDisabled={isBusy}
                    size="lg"
                    variant="secondary"
                    onPress={() => {
                      onUndo(ticket.id);
                    }}
                  >
                    {t('undo')}
                  </Button>
                ) : (
                  <Button
                    isDisabled={isBusy}
                    size="lg"
                    onPress={() => {
                      onAdmit(ticket.id);
                    }}
                  >
                    {t('letIn')}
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
