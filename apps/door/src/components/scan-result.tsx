'use client';

import {
  CircleCheckFill,
  CircleXmarkFill,
  CloudSlash,
  TriangleExclamationFill,
} from '@gravity-ui/icons';
import { languageOf, type ScanOutcome, type ScanResult } from '@mela/contracts';
import { formatDateTimeIn } from '@mela/i18n';
import { useEffect, useRef } from 'react';
import { useLocale, useTranslations } from 'use-intl';

type Tone = 'good' | 'warn' | 'bad';

const TONES: Record<ScanOutcome, Tone> = {
  ADMITTED: 'good',
  ALREADY_ADMITTED: 'warn',
  VOID: 'bad',
  WRONG_EVENT: 'bad',
  WRONG_GATE: 'bad',
  NOT_VALID: 'bad',
  EVENT_CANCELLED: 'bad',
  OUTSIDE_WINDOW: 'bad',
};

/*
 * The theme's own measured pairs, not Tailwind's swatches: the holder's name, the first-entry line
 * and "Tap to scan the next one" need 4.5:1 (WCAG 1.4.3) at a gate in daylight. Decision 376.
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
  const t = useTranslations('result');
  const language = languageOf(useLocale());
  const dismiss = useRef<HTMLButtonElement>(null);
  const tone = TONES[result.outcome];
  const at = (value: string) => formatDateTimeIn(value, { timeZone, language });
  const Icon = ICONS[tone];
  const { ticket, firstAdmission, otherEventName, allowedGateNames, entryWindow } = result;
  const when =
    entryWindow &&
    [
      entryWindow.from && t('from', { time: at(entryWindow.from) }),
      entryWindow.until && t('until', { time: at(entryWindow.until) }),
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
        <span className="text-4xl font-bold">{t(`outcomes.${result.outcome}`)}</span>
        {ticket && (
          <span className="flex flex-col gap-1 text-xl">
            <span className="font-semibold">{ticket.holderName}</span>
            <span>{ticket.ticketName}</span>
            {ticket.choices.length > 0 && <span>{ticket.choices.join(', ')}</span>}
          </span>
        )}
        {firstAdmission && (
          <span className="text-lg">
            {firstAdmission.gateName
              ? t('firstInAt', {
                  time: at(firstAdmission.at),
                  name: firstAdmission.byName,
                  gate: firstAdmission.gateName,
                })
              : t('firstIn', { time: at(firstAdmission.at), name: firstAdmission.byName })}
          </span>
        )}
        {otherEventName && (
          <span className="text-lg">{t('otherEvent', { event: otherEventName })}</span>
        )}
        {when && <span className="text-lg">{t('admits', { when })}</span>}
        {allowedGateNames.length > 0 && (
          <span className="text-lg">{t('sendTo', { gates: allowedGateNames.join(t('or')) })}</span>
        )}
        {isOffline && (
          // A fifth of black, not a third: on `--danger` a third takes this line to 4.69:1.
          <span className="flex items-center gap-2 rounded-full bg-black/20 px-3 py-1 text-base">
            <CloudSlash aria-hidden />
            {t('offline')}
          </span>
        )}
      </span>
      <span className="mt-6 text-base underline">{t('tap')}</span>
    </button>
  );
}
