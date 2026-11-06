'use client';

import {
  CircleCheckFill,
  CircleXmarkFill,
  CloudSlash,
  TriangleExclamationFill,
} from '@gravity-ui/icons';
import type { ScanOutcome, ScanResult } from '@ticketpulse/contracts';
import { formatDateTime } from '@ticketpulse/i18n';

type Tone = 'good' | 'warn' | 'bad';

const SCREENS: Record<ScanOutcome, { title: string; tone: Tone }> = {
  ADMITTED: { title: 'Let them in', tone: 'good' },
  ALREADY_ADMITTED: { title: 'Already used', tone: 'warn' },
  VOID: { title: 'Ticket cancelled', tone: 'bad' },
  WRONG_EVENT: { title: 'Wrong event', tone: 'bad' },
  WRONG_GATE: { title: 'Wrong gate', tone: 'bad' },
  NOT_VALID: { title: 'Not a valid ticket', tone: 'bad' },
  EVENT_CANCELLED: { title: 'This event is cancelled', tone: 'bad' },
  OUTSIDE_WINDOW: { title: 'Not for today', tone: 'bad' },
};

const BACKGROUNDS: Record<Tone, string> = {
  good: 'bg-green-700',
  warn: 'bg-amber-600',
  bad: 'bg-red-700',
};

const ICONS = { good: CircleCheckFill, warn: TriangleExclamationFill, bad: CircleXmarkFill };

export const isAdmitted = ({ outcome }: ScanResult) => outcome === 'ADMITTED';

export type ScanResultScreenProps = {
  result: ScanResult;
  isOffline: boolean;
  timeZone: string;
  onDone: () => void;
};

/** Readable at arm's length. Status is in words and an icon too, so colour never says it alone. */
export function ScanResultScreen({ result, isOffline, timeZone, onDone }: ScanResultScreenProps) {
  const { title, tone } = SCREENS[result.outcome];
  const Icon = ICONS[tone];
  const { ticket, firstAdmission, otherEventName, allowedGateNames, entryWindow } = result;
  const when =
    entryWindow &&
    [
      entryWindow.from && `from ${formatDateTime(entryWindow.from, { timeZone })}`,
      entryWindow.until && `until ${formatDateTime(entryWindow.until, { timeZone })}`,
    ]
      .filter(Boolean)
      .join(' ');

  // The whole screen is the colour of the answer, and a tap anywhere dismisses it, so it's a plain
  // button rather than a HeroUI one restyled out of recognition.
  return (
    <button
      className={`punch-in fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 p-6 text-center text-white ${BACKGROUNDS[tone]}`}
      type="button"
      onClick={onDone}
    >
      <span className="flex flex-col items-center gap-4" role="alert">
        <Icon aria-hidden className="size-24" />
        <span className="text-4xl font-bold">{title}</span>
        {ticket && (
          <span className="flex flex-col gap-1 text-xl">
            <span className="font-semibold">{ticket.holderName}</span>
            <span>{ticket.ticketName}</span>
            {ticket.choices.length > 0 && <span>{ticket.choices.join(', ')}</span>}
          </span>
        )}
        {firstAdmission && (
          <span className="text-lg">
            Let in {formatDateTime(firstAdmission.at, { timeZone })} by {firstAdmission.byName}
            {firstAdmission.gateName && ` at ${firstAdmission.gateName}`}
          </span>
        )}
        {otherEventName && <span className="text-lg">This ticket is for {otherEventName}</span>}
        {when && <span className="text-lg">This ticket admits {when}</span>}
        {allowedGateNames.length > 0 && (
          <span className="text-lg">Send them to {allowedGateNames.join(' or ')}</span>
        )}
        {isOffline && (
          <span className="flex items-center gap-2 rounded-full bg-black/30 px-3 py-1 text-base">
            <CloudSlash aria-hidden />
            Checked on this phone. It’ll be confirmed when there’s signal.
          </span>
        )}
      </span>
      <span className="mt-6 text-base underline">Tap to scan the next one</span>
    </button>
  );
}
