import * as Haptics from 'expo-haptics';
import { Link } from 'expo-router';
import { cn, PressableFeedback } from 'heroui-native';
import {
  createContext,
  useContext,
  useMemo,
  useRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { Platform, View, type AccessibilityActionEvent } from 'react-native';
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';

import { showMenu } from '../action-menu';
import { Text } from '../text';

import { ICONS, Icon, type IconName, type IconTone } from './icon';

/** What can be done to a row's thing, from its long-press menu or a swipe across it. */
export type RowAction = {
  label: string;
  icon: IconName;
  onPress: () => void;
  /** Ends or removes something: red in a menu, and on a swipe. */
  isDestructive?: boolean;
  /** A swipe's colour, where it isn't the destructive red: the accent for the row's main job. */
  tone?: SwipeTone;
};

export type SwipeTone = 'accent' | 'success' | 'warning' | 'neutral';

/** A row's long-press menu: its actions, and Android's sheet's title. */
export type RowMenu = {
  title: string;
  actions: readonly RowAction[];
  /** Cancel, in the app's words, for the rare phone with neither sheet. */
  cancel: string;
};

/** A row's swipes (decision 1082): one action from the start, a few from the end. */
export type RowSwipes = {
  /** Swiped from the start, as Mail marks a message read. Only on a tab's own list: a page pushed
   * onto another swipes back from its start. */
  leading?: RowAction;
  /** Swiped from the end, at most three, the destructive one last. */
  trailing?: readonly RowAction[];
};

/**
 * The actions VoiceOver and TalkBack offer on a row (its rotor's Actions), so nothing a swipe or a
 * long press reaches is reachable only by them.
 */
export function rowAccessibility(actions: readonly RowAction[]) {
  if (actions.length === 0) {
    return {};
  }

  return {
    accessibilityActions: actions.map(({ label }) => ({ name: label, label })),
    onAccessibilityAction: ({ nativeEvent }: AccessibilityActionEvent) => {
      actions.find(({ label }) => label === nativeEvent.actionName)?.onPress();
    },
  };
}

/**
 * A row's extras from its menu and swipes: Android's long press, and each action once for
 * VoiceOver's and TalkBack's actions on the row, the menu's words first, which are the fuller,
 * then any a swipe has that the menu hasn't.
 */
export function rowExtras(menu: RowMenu | undefined, swipes: RowSwipes | undefined) {
  const actions = [
    ...(menu?.actions ?? []),
    ...(swipes?.leading === undefined ? [] : [swipes.leading]),
    ...(swipes?.trailing ?? []),
  ].filter(
    (action, index, all) => all.findIndex(({ onPress }) => onPress === action.onPress) === index,
  );

  return { onLongPress: longPressOf(menu), actions };
}

/** The href a menu's link is given, never followed: a row's press stays the row's own. */
const NOWHERE = '/';

type RowMenuHostProps = {
  menu: RowMenu | undefined;
  /** The row's own press element, which the menu lifts on iOS. */
  children: ReactElement;
};

/**
 * A row's long-press menu (decision 1082). On iOS it is the system's own context menu, as Mail
 * and Files give a row: the row lifts, the page blurs behind it, and the actions open under it
 * with their symbols. Expo Router draws that menu for a link, so the row sits in one whose press
 * is turned back, and keeps its own. On Android a long press opens the same bottom sheet a row's
 * ellipsis does, after a tick of the phone.
 */
export function RowMenuHost({ menu, children }: RowMenuHostProps) {
  if (menu === undefined || menu.actions.length === 0 || Platform.OS !== 'ios') {
    return children;
  }

  return (
    <Link
      asChild
      href={NOWHERE}
      onPress={(event) => {
        event.preventDefault();
      }}
    >
      <Link.Trigger>{children}</Link.Trigger>
      <Link.Menu title={menu.title}>
        {menu.actions.map((action) => (
          <Link.MenuAction
            destructive={action.isDestructive}
            icon={ICONS[action.icon].ios}
            key={action.label}
            onPress={action.onPress}
          >
            {action.label}
          </Link.MenuAction>
        ))}
      </Link.Menu>
    </Link>
  );
}

/** Android's long press: a tick, then the row's menu as a sheet. Nothing on iOS, which has its own. */
export function longPressOf(menu: RowMenu | undefined): (() => void) | undefined {
  if (menu === undefined || menu.actions.length === 0 || Platform.OS === 'ios') {
    return undefined;
  }

  return () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    showMenu({ title: menu.title, actions: menu.actions, cancel: menu.cancel });
  };
}

/**
 * Whether a press that lands on a swiped row is a press on it (decision 1082). Gesture Handler
 * takes the drag but leaves the row's own press to fire as the finger lifts, so a swipe opened
 * the order it revealed actions for. A press at the end of a drag is the drag's, and one on an
 * open row closes it, as Mail's do; anything else is the row's.
 */
type SwipeGuard = { takesPress: () => boolean };

const SwipeGuardContext = createContext<SwipeGuard | null>(null);

/**
 * A row's press, kept from firing at the end of a drag or on a tap that closes the open row. It
 * passes the press's event on, which a long-press menu's link reads (`RowMenuHost`).
 */
export function useGuardedPress<Event>(
  onPress: ((event?: Event) => void) | undefined,
): ((event: Event) => void) | undefined {
  const guard = useContext(SwipeGuardContext);

  if (onPress === undefined || guard === null) {
    return onPress;
  }

  return (event) => {
    if (guard.takesPress()) {
      onPress(event);
    }
  };
}

/** How long a release keeps counting as the drag's, past the swipe's own callbacks. */
const RELEASE_MS = 250;

/** A drag the swipe never settles (a finger lifted mid-way) stops counting after this. */
const DRAG_MOST_MS = 3000;

/** The one row open at a time: opening another closes it, as Mail's rows do. */
let openRow: SwipeableMethods | null = null;

/** Each action's width, a thumb's press. */
const ACTION_WIDTH = 76;

const TONES = {
  accent: { fill: 'bg-accent', ink: 'accent-foreground', words: 'text-accent-foreground' },
  success: { fill: 'bg-success', ink: 'success-foreground', words: 'text-success-foreground' },
  warning: { fill: 'bg-warning', ink: 'warning-foreground', words: 'text-warning-foreground' },
  neutral: { fill: 'bg-default', ink: 'default-foreground', words: 'text-default-foreground' },
  danger: { fill: 'bg-danger', ink: 'danger-foreground', words: 'text-danger-foreground' },
} as const satisfies Record<SwipeTone | 'danger', { fill: string; ink: IconTone; words: string }>;

const toneOf = (action: RowAction) =>
  TONES[action.isDestructive === true ? 'danger' : (action.tone ?? 'neutral')];

type SwipeRowProps = {
  swipes: RowSwipes | undefined;
  /** The row's own ground, which covers the actions until it moves: the page's, or a card's. */
  ground: 'page' | 'card';
  children: ReactNode;
};

/**
 * A row that swipes to its actions (decision 1082), as Mail's and Reminders' do: across from the
 * end for a few, from the start for one. Each action's symbol and word grow in as the row moves,
 * a tap does it and the row closes, and a tick marks the row opening. One row is open at a time.
 * VoiceOver and TalkBack reach the same actions through the row's own (`rowAccessibility`).
 */
export function SwipeRow({ swipes, ground, children }: SwipeRowProps) {
  const row = useRef<SwipeableMethods>(null);
  const isDragging = useRef(false);
  const isOpen = useRef(false);
  const settles = useRef<ReturnType<typeof setTimeout>>(undefined);
  const guard = useMemo<SwipeGuard>(
    () => ({
      takesPress: () => {
        if (isDragging.current) {
          return false;
        }

        if (isOpen.current) {
          row.current?.close();

          return false;
        }

        return true;
      },
    }),
    [],
  );
  const dragFor = (ms: number) => {
    isDragging.current = true;
    clearTimeout(settles.current);
    settles.current = setTimeout(() => {
      isDragging.current = false;
    }, ms);
  };
  const leading = swipes?.leading;
  const trailing = swipes?.trailing ?? [];

  if (leading === undefined && trailing.length === 0) {
    return children;
  }

  return (
    <ReanimatedSwipeable
      friction={1.5}
      leftThreshold={ACTION_WIDTH / 2}
      onSwipeableClose={() => {
        isOpen.current = false;

        if (openRow === row.current) {
          openRow = null;
        }
      }}
      onSwipeableCloseStartDrag={() => {
        dragFor(DRAG_MOST_MS);
      }}
      onSwipeableOpenStartDrag={() => {
        dragFor(DRAG_MOST_MS);
      }}
      onSwipeableWillClose={() => {
        isOpen.current = false;
        dragFor(RELEASE_MS);
      }}
      onSwipeableWillOpen={() => {
        if (openRow !== null && openRow !== row.current) {
          openRow.close();
        }

        openRow = row.current;
        isOpen.current = true;
        dragFor(RELEASE_MS);
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }}
      overshootFriction={8}
      ref={row}
      renderLeftActions={
        leading === undefined
          ? undefined
          : (progress, _translation, methods) => (
              <SwipeActions actions={[leading]} methods={methods} progress={progress} />
            )
      }
      renderRightActions={
        trailing.length === 0
          ? undefined
          : (progress, _translation, methods) => (
              <SwipeActions actions={trailing} methods={methods} progress={progress} />
            )
      }
      rightThreshold={ACTION_WIDTH / 2}
    >
      <SwipeGuardContext value={guard}>
        <View className={ground === 'page' ? 'bg-background' : 'bg-surface'}>{children}</View>
      </SwipeGuardContext>
    </ReanimatedSwipeable>
  );
}

type SwipeActionsProps = {
  actions: readonly RowAction[];
  progress: SharedValue<number>;
  methods: SwipeableMethods;
};

/**
 * The actions behind a row, side by side, filled in their colours. Drawn only while the row is
 * moved off them (decision 1083): Gesture Handler keeps them behind a closed row, and Android
 * fades a row in child by child, so a fill showed through a row that was fading in.
 */
function SwipeActions({ actions, progress, methods }: SwipeActionsProps) {
  const shown = useAnimatedStyle(() => ({ opacity: progress.value > 0 ? 1 : 0 }));

  return (
    <Animated.View className="flex-row" style={[{ width: ACTION_WIDTH * actions.length }, shown]}>
      {actions.map((action) => (
        <SwipeAction
          action={action}
          key={action.label}
          onDone={() => {
            methods.close();
          }}
          progress={progress}
        />
      ))}
    </Animated.View>
  );
}

type SwipeActionProps = { action: RowAction; progress: SharedValue<number>; onDone: () => void };

/** One action: its symbol over its word, growing in as the row moves off it. */
function SwipeAction({ action, progress, onDone }: SwipeActionProps) {
  const tone = toneOf(action);
  const grow = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.2, 0.8], [0, 1], Extrapolation.CLAMP),
    transform: [{ scale: interpolate(progress.value, [0, 1], [0.6, 1], Extrapolation.CLAMP) }],
  }));

  return (
    <PressableFeedback
      accessibilityLabel={action.label}
      accessibilityRole="button"
      animation={false}
      className={cn('flex-1 items-center justify-center', tone.fill)}
      onPress={() => {
        onDone();
        action.onPress();
      }}
    >
      <Animated.View className="items-center gap-1 px-1" style={grow}>
        <Icon name={action.icon} size={20} tone={tone.ink} weight="semibold" />
        {/* One short word, as Mail's are: the word is written to fit, never shrunk (1082). */}
        <Text className={cn('text-xs font-medium', tone.words)} numberOfLines={1}>
          {action.label}
        </Text>
      </Animated.View>
    </PressableFeedback>
  );
}
