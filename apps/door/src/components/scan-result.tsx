'use client';

import {
  CircleCheckFill,
  CircleXmarkFill,
  CloudSlash,
  TriangleExclamationFill,
} from '@gravity-ui/icons';
import type { ScanOutcome, ScanResult } from '@mela/contracts';
import { formatDateTime } from '@mela/i18n';
import { useEffect, useRef } from 'react';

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

/*
 * The theme's own measured pairs, not Tailwind's swatches, which went round `theme.css` entirely.
 * `bg-amber-600` under `text-white` was 3.19:1, and the holder's name, the first-entry line and
 * "Tap to scan the next one" all need 4.5 (WCAG 1.4.3) on a duplicate scan read in daylight at a
 * gate. On this always-dark app the tokens measure 10.0, 11.2 and 6.3.
 */
const SURFACES: Record<Tone, string> = {
  good: 'bg-success text-success-foreground',
  warn: 'bg-warning text-warning-foreground',
  bad: 'bg-danger text-danger-foreground',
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
  const dismiss = useRef<HTMLButtonElement>(null);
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

  /*
   * It covers the screen, so it has to hold focus and hand it back, or the tab bar and the camera
   * underneath stay reachable behind it (WCAG 2.4.3). `scanner-screen.tsx` makes them inert while
   * this is up; this end takes the focus and returns it where it was on the way out.
   */
  useEffect(() => {
    const before = document.activeElement;

    dismiss.current?.focus();

    return () => {
      if (before instanceof HTMLElement) {
        before.focus();
      }
    };
  }, []);

  // The whole screen is the colour of the answer, and a tap anywhere dismisses it, so it's a plain
  // button rather than a HeroUI one restyled out of recognition.
  return (
    <button
      ref={dismiss}
      className={`punch-in fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 p-6 text-center ${SURFACES[tone]}`}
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
          // A fifth of black, not a third: on `--danger` a third took this line to 4.69:1.
          <span className="flex items-center gap-2 rounded-full bg-black/20 px-3 py-1 text-base">
            <CloudSlash aria-hidden />
            Checked on this phone. It’ll be confirmed when there’s signal.
          </span>
        )}
      </span>
      <span className="mt-6 text-base underline">Tap to scan the next one</span>
    </button>
  );
}
