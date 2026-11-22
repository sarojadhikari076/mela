import type { ScanResult } from '@mela/contracts';
import { formatTimeIn } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Icon, type IconName, type IconTone } from '@mela/native/ui/icon';
import { useMotion } from '@mela/native/ui/motion';
import { cn, PressableFeedback } from 'heroui-native';
import { ScrollView, View } from 'react-native';
import Animated, { Easing, ZoomIn } from 'react-native-reanimated';
import { useLocale, useTranslations } from 'use-intl';

import type { DoorAnswer } from './use-door';

export type Tone = 'success' | 'warning' | 'danger';

/**
 * Each verdict's colour, its icon and its button, from HeroUI Native's state colours and the
 * text drawn on them, so both themes keep their contrast: the solid button is the panel's own
 * colour pair the other way round, the quiet one a wash of its text colour.
 */
const TONES = {
  success: {
    panel: 'bg-success',
    text: 'text-success-foreground',
    icon: 'checkCircle',
    iconTone: 'success-foreground',
    solid: 'bg-success-foreground',
    solidText: 'text-success',
    solidIcon: 'success',
    wash: 'bg-success-foreground/15',
  },
  warning: {
    panel: 'bg-warning',
    text: 'text-warning-foreground',
    icon: 'alert',
    iconTone: 'warning-foreground',
    solid: 'bg-warning-foreground',
    solidText: 'text-warning',
    solidIcon: 'warning',
    wash: 'bg-warning-foreground/15',
  },
  danger: {
    panel: 'bg-danger',
    text: 'text-danger-foreground',
    icon: 'close',
    iconTone: 'danger-foreground',
    solid: 'bg-danger-foreground',
    solidText: 'text-danger',
    solidIcon: 'danger',
    wash: 'bg-danger-foreground/15',
  },
} as const satisfies Record<
  Tone,
  {
    panel: string;
    text: string;
    icon: IconName;
    iconTone: IconTone;
    solid: string;
    solidText: string;
    solidIcon: IconTone;
    wash: string;
  }
>;

type Look = (typeof TONES)[Tone];

/**
 * Doc 04's punch-in: a decisive answer landing at once, a little under its size and past it as it
 * settles, on the base duration. Off with the rest of the app's motion.
 */
const PUNCH_IN = ZoomIn.duration(180)
  .easing(Easing.out(Easing.back(1.6)))
  .withInitialValues({ scale: 0.94 });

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

type WordsProps = { answer: DoorAnswer; timeZone: string; look: Look };

/** The verdict in one huge word under its icon, who it is under that, then why, then how sure. */
function VerdictWords({ answer, timeZone, look }: WordsProps) {
  const t = useTranslations('door');
  const result = answer.kind === 'result' ? answer.result : null;
  const isOffline = answer.kind === 'result' && answer.isOffline;
  const reason = useReason(result, timeZone);

  return (
    <View className="flex-1 items-center justify-center gap-5 py-4">
      <View
        accessibilityElementsHidden
        className={cn('size-28 items-center justify-center rounded-full', look.wash)}
        importantForAccessibility="no-hide-descendants"
      >
        <Icon name={look.icon} size={64} tone={look.iconTone} weight="bold" />
      </View>
      <View className="items-center gap-2">
        {/* An outcome is a word or three, read from arm's length; a problem is a sentence. */}
        <Text
          accessibilityRole="header"
          className={cn(
            'text-center font-bold',
            result ? 'text-[44px] leading-[52px]' : 'text-2xl',
            look.text,
          )}
        >
          {result ? t(`outcomes.${result.outcome}`) : answer.kind === 'problem' && answer.message}
        </Text>
        {result?.ticket && (
          <Text className={cn('text-center text-xl font-semibold', look.text)}>
            {`${result.ticket.holderName} · ${result.ticket.ticketName}`}
          </Text>
        )}
        {reason !== null && (
          <Text className={cn('text-center text-base', look.text)}>{reason}</Text>
        )}
        {isOffline && (
          <Text className={cn('text-center text-sm opacity-90', look.text)}>
            {t('checkedHere')}
          </Text>
        )}
      </View>
    </View>
  );
}

/**
 * A scan's verdict, in the reader's place until the next (doc 23's scanner; doc 04's "full-screen
 * result, readable from arm's length"): the whole panel in its colour, the verdict's icon large and
 * its word huge, who it is, and why; the next scan under the thumb, and undo for someone just let
 * in with signal.
 */
export function VerdictCard({ answer, timeZone, onUndo, onNext, onLetInMore }: VerdictCardProps) {
  const isMoving = useMotion();
  const look = TONES[toneOf(answer)];
  const result = answer.kind === 'result' ? answer.result : null;
  const isOffline = answer.kind === 'result' && answer.isOffline;
  const canUndo = result?.outcome === 'ADMITTED' && !isOffline;

  return (
    <Animated.View
      accessibilityLiveRegion="assertive"
      className={cn('flex-1 overflow-hidden rounded-3xl', look.panel)}
      entering={isMoving ? PUNCH_IN : undefined}
      style={{ borderCurve: 'continuous' }}
    >
      <ScrollView contentContainerClassName="grow gap-6 p-5" showsVerticalScrollIndicator={false}>
        <VerdictWords answer={answer} look={look} timeZone={timeZone} />
        <VerdictActions
          canUndo={canUndo}
          look={look}
          onLetInMore={onLetInMore}
          onNext={onNext}
          onUndo={onUndo}
        />
      </ScrollView>
    </Animated.View>
  );
}

type VerdictButtonProps = {
  label: string;
  icon: IconName;
  look: Look;
  isSolid: boolean;
  onPress: () => void;
  className?: string;
};

/**
 * A button drawn on the verdict's own colour, where the app's red one would clash with green and
 * vanish into red: solid in the panel's text colour, or a quiet wash of it. 56 points tall.
 */
function VerdictButton({ label, icon, look, isSolid, onPress, className }: VerdictButtonProps) {
  return (
    <PressableFeedback
      accessibilityRole="button"
      animation={{ scale: { value: 0.97 } }}
      className={cn(
        'h-14 flex-row items-center justify-center gap-2 rounded-full px-5',
        isSolid ? look.solid : look.wash,
        className,
      )}
      onPress={onPress}
    >
      <Icon
        name={icon}
        size={18}
        tone={isSolid ? look.solidIcon : look.iconTone}
        weight="semibold"
      />
      <Text
        className={cn('text-lg font-medium', isSolid ? look.solidText : look.text)}
        numberOfLines={1}
      >
        {label}
      </Text>
    </PressableFeedback>
  );
}

type VerdictActionsProps = Pick<VerdictCardProps, 'onUndo' | 'onNext' | 'onLetInMore'> & {
  canUndo: boolean;
  look: Look;
};

/** The next scan, undo for someone just let in with signal, and a pass's late arrivals. */
function VerdictActions({ canUndo, look, onUndo, onNext, onLetInMore }: VerdictActionsProps) {
  const t = useTranslations('door');
  const hasMore = onLetInMore !== undefined;

  return (
    <View className="gap-3">
      {onLetInMore && (
        <VerdictButton
          icon="guests"
          isSolid
          label={t('letInMore')}
          look={look}
          onPress={onLetInMore}
        />
      )}
      <View className="flex-row gap-3">
        <VerdictButton
          className="flex-1"
          icon="scan"
          isSolid={!hasMore}
          label={t('next')}
          look={look}
          onPress={onNext}
        />
        {canUndo && (
          <VerdictButton
            icon="undo"
            isSolid={false}
            label={t('undo')}
            look={look}
            onPress={onUndo}
          />
        )}
      </View>
    </View>
  );
}
