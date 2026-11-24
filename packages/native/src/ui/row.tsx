import { Card, cn, PressableFeedback, Separator } from 'heroui-native';
import {
  Children,
  createContext,
  Fragment,
  isValidElement,
  useContext,
  type ReactNode,
} from 'react';
import { Platform, View, type GestureResponderEvent } from 'react-native';

import { Text } from '../text';

import { Icon, type IconName } from './icon';
import {
  RowMenuHost,
  rowAccessibility,
  rowExtras,
  SwipeRow,
  useGuardedPress,
  type RowAction,
  type RowMenu,
  type RowSwipes,
} from './row-actions';

/** What a row's second line says by its colour, beside its words. */
export type RowTone = 'muted' | 'warning' | 'danger' | 'success';

const SUBTITLE_TONES = {
  muted: 'text-muted',
  warning: 'text-warning',
  danger: 'text-danger',
  success: 'text-success',
} as const satisfies Record<RowTone, string>;

export type ListRowProps = {
  title: string;
  /** Under the title: what tells two rows apart, such as the code and the event. */
  subtitle?: string;
  subtitleTone?: RowTone;
  /** Before the words: an `IconTile`, an avatar or a `DateTile`. */
  leading?: ReactNode;
  /** The row's figure at its end, such as an amount, in tabular figures. */
  value?: string;
  /** Under the figure: when, or how many. */
  valueDetail?: string;
  /** At the end in place of a figure, or under it: a chip, a switch, a button. */
  trailing?: ReactNode;
  /**
   * A control of its own beside the row, outside the row's press, such as Call or Remind: VoiceOver
   * and TalkBack reach it as a button of its own, and the row drops its chevron for it.
   */
  accessory?: ReactNode;
  /** The figure's colour, for money coming in. */
  valueTone?: 'foreground' | 'success' | 'danger';
  /** A row that opens something ends in the chevron iOS draws for one. */
  onPress?: () => void;
  /**
   * What a press does, which the row's end says: opens a page (a chevron, the default), opens a
   * menu of what to do with it (an ellipsis), leaves the app for the browser (an arrow out, as
   * iOS's Settings marks a link to the web), or does what its title says after a yes, such as
   * releasing a hold (nothing at its end: the house's accent is red, so its title stays in the
   * body's colour rather than read as a danger).
   */
  pressOpens?: 'page' | 'menu' | 'browser' | 'action';
  /** As a finger lands, before it lifts: where a row starts reading what it opens. */
  onPressIn?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  /** Lines the title may take before it's cut short: one, or two for a name that needs it. */
  titleLines?: 1 | 2;
  /**
   * Lines the subtitle may take: one keeps a list's rhythm, two for a reason in a sentence. Never
   * more: an explanation belongs in the section's footer, not wrapping inside a row.
   */
  subtitleLines?: 1 | 2;
  /** Not pressable for now, such as while a switch is under way; drawn faded. */
  isDisabled?: boolean;
  /**
   * One of a choice, as iOS's pickers list them: true for the one chosen, false for the others, and
   * said to VoiceOver and TalkBack. A choice opens nothing, so it ends in no chevron.
   */
  isSelected?: boolean;
  /** Its title in the danger colour, for a row that ends something, such as signing out. */
  isDestructive?: boolean;
  /** A long press's menu (1082): iOS's context menu over the lifted row, Android's sheet. */
  menu?: RowMenu;
  /** What a swipe across the row reveals (decision 1082): one from the start, a few from the end. */
  swipes?: RowSwipes;
};

type RowWordsProps = Pick<
  ListRowProps,
  'title' | 'subtitle' | 'subtitleTone' | 'titleLines' | 'subtitleLines' | 'isDestructive'
>;

/** A row's words: its title, and the one muted line that tells it apart. */
function RowWords({
  title,
  subtitle,
  subtitleTone = 'muted',
  titleLines = 1,
  subtitleLines = 1,
  isDestructive = false,
}: RowWordsProps) {
  return (
    <View className="flex-1 gap-0.5">
      <Text
        className={cn('text-base font-medium', isDestructive ? 'text-danger' : 'text-foreground')}
        numberOfLines={titleLines}
      >
        {title}
      </Text>
      {subtitle !== undefined && subtitle !== '' && (
        <Text className={cn('text-sm', SUBTITLE_TONES[subtitleTone])} numberOfLines={subtitleLines}>
          {subtitle}
        </Text>
      )}
    </View>
  );
}

type RowEndProps = Pick<ListRowProps, 'value' | 'valueDetail' | 'trailing' | 'valueTone'>;

const VALUE_TONES = {
  foreground: 'text-foreground',
  success: 'text-success',
  danger: 'text-danger',
} as const;

/** A row's end: its figure, what's under it, and a chip or a control. */
function RowEnd({ value, valueDetail, trailing, valueTone = 'foreground' }: RowEndProps) {
  if (value === undefined && valueDetail === undefined && trailing === undefined) {
    return null;
  }

  return (
    // Room for a phone number or a reference beside a short label; the title gives way first.
    <View className="max-w-[55%] shrink-0 items-end gap-1">
      {value !== undefined && (
        <Text
          className={cn('text-base font-semibold tabular-nums', VALUE_TONES[valueTone])}
          numberOfLines={1}
        >
          {value}
        </Text>
      )}
      {valueDetail !== undefined && (
        <Text className="text-xs text-muted tabular-nums" numberOfLines={1}>
          {valueDetail}
        </Text>
      )}
      {trailing}
    </View>
  );
}

/** Each end's glyph, the ellipsis and the arrow out drawn a little larger than the chevron. */
const END_ICONS = {
  page: { name: 'chevronRight', size: 13 },
  menu: { name: 'more', size: 15 },
  browser: { name: 'external', size: 13 },
} as const satisfies Record<string, { name: IconName; size: number }>;

/**
 * What a row's end shows of where a press goes: a chevron for a page, an ellipsis for a menu, an
 * arrow out for the browser.
 * A choice, or an action such as signing out, ends with neither: it opens nothing.
 */
function rowEnd({
  onPress,
  isSelected,
  isDestructive,
  accessory,
  pressOpens,
}: Pick<ListRowProps, 'onPress' | 'isSelected' | 'isDestructive' | 'accessory' | 'pressOpens'>) {
  const opensNothing =
    !onPress ||
    isSelected !== undefined ||
    isDestructive === true ||
    accessory !== undefined ||
    pressOpens === 'action';

  return opensNothing ? null : (pressOpens ?? 'page');
}

/**
 * One line of a list, the shape every list in the app takes (decision 1015): what it is in the
 * body's weight, what tells it apart under it in the muted colour, its figure at the end, and the
 * chevron if a tap opens it. Pressed, it lights as iOS's own rows do, or ripples on Android, rather
 * than shrinking: a row is part of a list, not a button standing alone.
 */
export function ListRow({
  leading,
  value,
  valueDetail,
  valueTone,
  trailing,
  accessory,
  onPress,
  onPressIn,
  accessibilityLabel,
  accessibilityHint,
  isDisabled = false,
  isSelected,
  pressOpens = 'page',
  menu,
  swipes,
  ...words
}: ListRowProps) {
  const look = useListLook();
  const end = rowEnd({ onPress, isSelected, accessory, pressOpens, ...words });
  const extras = rowExtras(menu, swipes);
  const content = (
    <View className={cn('min-h-12 flex-row items-center gap-3 py-2', ROW_PADDING[look])}>
      {leading}
      <RowWords {...words} />
      <RowEnd trailing={trailing} value={value} valueDetail={valueDetail} valueTone={valueTone} />
      {end !== null && (
        <Icon
          name={END_ICONS[end].name}
          size={END_ICONS[end].size}
          tone="muted"
          weight="semibold"
        />
      )}
    </View>
  );

  const pressable = (
    <RowMenuHost menu={menu}>
      <PressableRow
        accessibilityHint={accessibilityHint}
        accessibilityLabel={accessibilityLabel}
        actions={extras.actions}
        isDisabled={isDisabled}
        isSelected={isSelected}
        onLongPress={extras.onLongPress}
        onPress={onPress}
        onPressIn={onPressIn}
      >
        {content}
      </PressableRow>
    </RowMenuHost>
  );

  return (
    <SwipeRow ground={look === 'plain' ? 'page' : 'card'} swipes={swipes}>
      {accessory === undefined ? (
        pressable
      ) : (
        <View className="flex-row items-center">
          <View className="flex-1">{pressable}</View>
          <View className={look === 'plain' ? 'pr-5' : 'pr-4'}>{accessory}</View>
        </View>
      )}
    </SwipeRow>
  );
}

export type PressableRowProps = Pick<
  ListRowProps,
  'onPressIn' | 'accessibilityLabel' | 'accessibilityHint' | 'isDisabled' | 'isSelected'
> & {
  /** Given its event, which a long-press menu's link reads to keep the press the row's own. */
  onPress?: (event?: GestureResponderEvent) => void;
  children: ReactNode;
  /** Android's long press, for the row's menu. */
  onLongPress?: () => void;
  /** What VoiceOver and TalkBack offer beside the press: the row's swipes and menu. */
  actions?: readonly RowAction[];
};

/** A row's press: lit as iOS's rows light, or rippled on Android; plain where it opens nothing. */
export function PressableRow({
  onPress,
  onPressIn,
  accessibilityLabel,
  accessibilityHint,
  isDisabled = false,
  isSelected,
  onLongPress,
  actions = [],
  children,
}: PressableRowProps) {
  const press = useGuardedPress(onPress);
  if (!onPress && !onLongPress) {
    return (
      <View
        accessibilityLabel={accessibilityLabel}
        accessible={accessibilityLabel !== undefined || actions.length > 0}
        {...rowAccessibility(actions)}
      >
        {children}
      </View>
    );
  }

  return (
    <PressableFeedback
      {...rowAccessibility(actions)}
      onLongPress={onLongPress}
      accessibilityHint={accessibilityHint}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, selected: isSelected }}
      animation={false}
      className={cn(isDisabled && 'opacity-50')}
      isDisabled={isDisabled}
      onPress={press}
      onPressIn={onPressIn}
    >
      {Platform.OS === 'ios' ? <PressableFeedback.Highlight /> : <PressableFeedback.Ripple />}
      {children}
    </PressableFeedback>
  );
}

/**
 * How a list sits on its page (decision 1015). Plain, for a list of things (orders, bookings,
 * events, a page's payments): its rows run the screen's width on the page's own ground, 20 points
 * in, a hairline between each, as iOS's Mail and Messages draw a list, so the words get the width
 * a card's own padding took. Inset, for a short group of settings or a page's actions: one rounded
 * card inside the page's margins, as iOS's Settings draws one.
 */
export type ListLook = 'plain' | 'inset';

const ListLookContext = createContext<ListLook>('inset');

const useListLook = () => useContext(ListLookContext);

/** A row's own padding across: the page's margin in a plain list, the card's in an inset one. */
const ROW_PADDING = { plain: 'px-5', inset: 'px-4' } as const satisfies Record<ListLook, string>;

/** Where a separator starts: under the words, past a leading tile, or edge to edge. */
export type ListInset = 'text' | 'leading' | 'none';

const INSETS = {
  plain: {
    text: 'ml-5',
    // The margin, a 36-point tile and the gap after it, so the line starts under the words.
    leading: 'ml-[68px]',
    none: '',
  },
  inset: {
    text: 'ml-4',
    leading: 'ml-[64px]',
    none: '',
  },
} as const satisfies Record<ListLook, Record<ListInset, string>>;

type ListCardProps = {
  children: ReactNode;
  inset?: ListInset;
  /** Plain for a list of things; inset for settings and actions. */
  look?: ListLook;
  className?: string;
};

/**
 * A list's rows with a hairline between each that starts where the words do. Plain, the rows run
 * the screen's width past the page's margins and light edge to edge when pressed; inset, they sit
 * on one card and light to its rounded edge.
 */
export function ListCard({ children, inset = 'text', look = 'plain', className }: ListCardProps) {
  const rows = Children.toArray(children).filter(isValidElement);
  const body = rows.map((row, index) => (
    <Fragment key={row.key ?? index}>
      {index > 0 && <Separator className={INSETS[look][inset]} />}
      {row}
    </Fragment>
  ));

  return (
    <ListLookContext.Provider value={look}>
      {look === 'plain' ? (
        <View className={cn('-mx-5', className)}>{body}</View>
      ) : (
        <Card className={cn('p-0', className)}>{body}</Card>
      )}
    </ListLookContext.Provider>
  );
}

type PlainRowsProps = { children: ReactNode };

/** Rows drawn one at a time, as a recycled list draws them, in the plain look. */
export function PlainRows({ children }: PlainRowsProps) {
  return <ListLookContext.Provider value="plain">{children}</ListLookContext.Provider>;
}

/**
 * Rows drawn one at a time on a card the caller holds, in the inset look, as a list a finger
 * reorders draws them (decision 1080).
 */
export function InsetRows({ children }: PlainRowsProps) {
  return <ListLookContext.Provider value="inset">{children}</ListLookContext.Provider>;
}
