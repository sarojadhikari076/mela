import type { ScanResult } from '@mela/contracts';
import { formatTimeIn } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Button } from 'heroui-native';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import type { DoorAnswer } from './use-door';

export type Tone = 'success' | 'warning' | 'danger';

const TONES: Record<Tone, { panel: string; text: string }> = {
  success: { panel: 'bg-success', text: 'text-success-foreground' },
  warning: { panel: 'bg-warning', text: 'text-warning-foreground' },
  danger: { panel: 'bg-danger', text: 'text-danger-foreground' },
};

/** Green to let in, amber to send elsewhere or another time, red for no. */
export function toneOf(answer: DoorAnswer): Tone {
  if (answer.kind === 'problem') {
    return 'danger';
  }

  const { outcome } = answer.result;

  if (outcome === 'ADMITTED') {
    return 'success';
  }

  return outcome === 'WRONG_GATE' || outcome === 'OUTSIDE_WINDOW' ? 'warning' : 'danger';
}

type DoorWords = ReturnType<typeof useTranslations<'door'>>;

type ReasonArgs = { result: ScanResult; t: DoorWords; time: (at: string) => string };

/** Why, for each outcome that has a reason to give: who let them in first, where to go, and so on. */
const REASONS: Partial<Record<ScanResult['outcome'], (args: ReasonArgs) => string | null>> = {
  ALREADY_ADMITTED: ({ result: { firstAdmission: first }, t, time }) => {
    if (!first) {
      return null;
    }

    return first.gateName === null
      ? t('firstIn', { time: time(first.at), name: first.byName })
      : t('firstInAt', { time: time(first.at), name: first.byName, gate: first.gateName });
  },
  WRONG_EVENT: ({ result, t }) =>
    result.otherEventName === null ? null : t('otherEvent', { event: result.otherEventName }),
  WRONG_GATE: ({ result, t }) =>
    result.allowedGateNames.length === 0
      ? null
      : t('sendTo', { gates: result.allowedGateNames.join(t('or')) }),
  ADMITTED: ({ result, t }) =>
    result.ticket && result.ticket.admits > 1
      ? t('peopleIn', { people: result.admission?.people ?? 1, admits: result.ticket.admits })
      : null,
};

/** Why, in a line, or null when the outcome says it all. */
function useReason(result: ScanResult | null, timeZone: string): string | null {
  const t = useTranslations('door');
  const language = useLocale();
  const reason = result ? REASONS[result.outcome] : undefined;

  return result && reason
    ? reason({ result, t, time: (at) => formatTimeIn(at, { timeZone, language }) })
    : null;
}

export type VerdictCardProps = {
  answer: DoorAnswer;
  /** The event's own time zone, for when someone was first let in. */
  timeZone: string;
  onUndo: () => void;
  onNext: () => void;
  /** A household's pass with room on it, online: its late arrivals (decision 930). */
  onLetInMore?: (() => void) | undefined;
};

/**
 * A scan's verdict, filling the reader's place until the next (doc 23's scanner): its colour and
 * word first, who it is, and why; undo for someone just let in with signal.
 */
export function VerdictCard({ answer, timeZone, onUndo, onNext, onLetInMore }: VerdictCardProps) {
  const t = useTranslations('door');
  const tone = TONES[toneOf(answer)];
  const result = answer.kind === 'result' ? answer.result : null;
  const isOffline = answer.kind === 'result' && answer.isOffline;
  const canUndo = result?.outcome === 'ADMITTED' && !isOffline;
  const reason = useReason(result, timeZone);

  return (
    <View
      accessibilityLiveRegion="assertive"
      className={`min-h-72 justify-between gap-4 rounded-2xl p-6 ${tone.panel}`}
    >
      <View className="gap-2">
        <Text accessibilityRole="header" className={`text-3xl font-bold ${tone.text}`}>
          {result ? t(`outcomes.${result.outcome}`) : answer.kind === 'problem' && answer.message}
        </Text>
        {result?.ticket && (
          <Text className={`text-xl font-semibold ${tone.text}`}>
            {`${result.ticket.holderName} · ${result.ticket.ticketName}`}
          </Text>
        )}
        {reason !== null && <Text className={`text-base ${tone.text}`}>{reason}</Text>}
        {isOffline && <Text className={`text-sm ${tone.text}`}>{t('checkedHere')}</Text>}
      </View>
      <VerdictActions canUndo={canUndo} onLetInMore={onLetInMore} onNext={onNext} onUndo={onUndo} />
    </View>
  );
}

type VerdictActionsProps = Pick<VerdictCardProps, 'onUndo' | 'onNext' | 'onLetInMore'> & {
  canUndo: boolean;
};

/** The next scan, undo for someone just let in with signal, and a pass's late arrivals. */
function VerdictActions({ canUndo, onUndo, onNext, onLetInMore }: VerdictActionsProps) {
  const t = useTranslations('door');

  return (
    <View className="gap-3">
      {onLetInMore && <Button onPress={onLetInMore}>{t('letInMore')}</Button>}
      <View className="flex-row gap-3">
        <Button className="flex-1" onPress={onNext} variant="secondary">
          {t('next')}
        </Button>
        {canUndo && (
          <Button onPress={onUndo} variant="tertiary">
            {t('undo')}
          </Button>
        )}
      </View>
    </View>
  );
}
