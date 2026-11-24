import { Card, Chip, cn, PressableFeedback, Separator } from 'heroui-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeInDown } from 'react-native-reanimated';

import { Text } from '../text';

import { Sparkline } from './charts';
import { Icon, type IconName } from './icon';
import { useMotion } from './motion';

type FigureProps = { value: string; className: string | undefined };

/**
 * A figure that settles in from just below when it changes, as the range over it is switched
 * (decision 1082), rather than jumping; drawn once more for each new value, so a refresh that
 * brings the same figure does nothing.
 */
function Figure({ value, className }: FigureProps) {
  const hasMotion = useMotion();

  return (
    <Animated.View
      className="shrink"
      entering={
        hasMotion
          ? FadeInDown.duration(240)
              .easing(Easing.out(Easing.cubic))
              .withInitialValues({ translateY: 6 })
          : undefined
      }
      key={value}
    >
      <Text adjustsFontSizeToFit className={className} numberOfLines={1}>
        {value}
      </Text>
    </Animated.View>
  );
}

export type Change = { percent: string; isUp: boolean };

type TrendChipProps = { change: Change };

/**
 * How far a figure moved against the days before, as HeroUI Pro's TrendChip: an arrow and the
 * percentage on a soft chip, green up and red down. The figure's own label says it in words.
 */
export function TrendChip({ change }: TrendChipProps) {
  const tone = change.isUp ? 'success' : 'danger';

  return (
    <Chip
      accessibilityElementsHidden
      className="gap-0.5 px-2"
      color={tone}
      importantForAccessibility="no-hide-descendants"
      size="sm"
      variant="soft"
    >
      <Icon
        name={change.isUp ? 'trendUp' : 'trendDown'}
        size={11}
        tone={`${tone}-soft-foreground`}
        weight="bold"
      />
      <Chip.Label className="tabular-nums">{change.percent}</Chip.Label>
    </Chip>
  );
}

/** A sparkline's colour: the trend's, or muted with nothing to compare it with. */
function trendTone(change: Change | null | undefined) {
  if (!change) {
    return 'muted';
  }

  return change.isUp ? 'success' : 'danger';
}

type StatHeaderProps = { label: string; icon?: IconName };

/** A figure's first line: its icon and label, the whole width to itself. */
function StatHeader({ label, icon }: StatHeaderProps) {
  return (
    <View className="flex-row gap-1.5">
      {icon && (
        <View className="h-5 justify-center">
          <Icon name={icon} size={15} tone="muted" />
        </View>
      )}
      <Text
        adjustsFontSizeToFit
        className="flex-1 text-sm font-medium text-muted"
        minimumFontScale={0.8}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}

type StatValueProps = { value: string; footnote?: string; isHero: boolean; change?: Change | null };

/**
 * The figure itself, shrinking to fit its card rather than wrapping, its trend beside it as Pro's
 * KPI sets it, and what it's measured against.
 */
function StatValue({ value, footnote, isHero, change }: StatValueProps) {
  return (
    <View className="gap-1">
      {/* Level with the digits rather than their line box, which iOS pads above them. */}
      <View className="flex-row items-end gap-2">
        <Figure
          className={cn(
            'text-foreground tabular-nums',
            isHero ? 'text-4xl font-bold' : 'text-2xl font-semibold',
          )}
          value={value}
        />
        {change && (
          <View className={isHero ? 'pb-1.5' : 'pb-0.5'}>
            <TrendChip change={change} />
          </View>
        )}
      </View>
      {footnote !== undefined && <Text className="text-xs text-muted">{footnote}</Text>}
    </View>
  );
}

export type StatCardProps = {
  label: string;
  value: string;
  icon?: IconName;
  change?: Change | null;
  /** Under the value, such as "vs the 30 days before". */
  footnote?: string;
  /** The figure's days, drawn under it in the trend's colour. */
  series?: readonly number[];
  /** The page's headline figure, across the row; the others share one. */
  isHero?: boolean;
  /** Where the figure's detail lives: Orders opens the orders. */
  onPress?: () => void;
  /** The whole card in words: label, value and change. */
  accessibilityLabel: string;
  /** Under the value in place of a line: a progress bar, a count. */
  children?: ReactNode;
};

/**
 * One figure, as HeroUI Pro's KPI card lays one out (decision 1015): its label with an icon, its
 * trend at the end of that line, the value large in tabular figures, and its days as a sparkline
 * along the bottom. A card that opens the figure's detail presses in a little.
 */
export function StatCard({
  label,
  value,
  icon,
  change,
  footnote,
  series,
  isHero = false,
  onPress,
  accessibilityLabel,
  children,
}: StatCardProps) {
  const body = (
    <Card className="flex-1 gap-2.5 p-4">
      <StatHeader icon={icon} label={label} />
      <StatValue change={change} footnote={footnote} isHero={isHero} value={value} />
      {children}
      {series && series.length > 1 && (
        // Along the card's foot, so two cards side by side end level whatever their labels.
        <View className="mt-auto">
          <Sparkline height={isHero ? 48 : 28} series={series} tone={trendTone(change)} />
        </View>
      )}
    </Card>
  );

  const frame = isHero ? 'w-full' : 'min-w-[44%] flex-1';

  if (!onPress) {
    return (
      <View accessibilityLabel={accessibilityLabel} accessible className={frame}>
        {body}
      </View>
    );
  }

  return (
    <PressableFeedback
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      animation={{ scale: { value: 0.98 } }}
      className={frame}
      onPress={onPress}
    >
      {body}
    </PressableFeedback>
  );
}

export type StatGroupItem = Omit<StatCardProps, 'isHero' | 'children' | 'footnote'>;

type StatGroupProps = { items: readonly StatGroupItem[] };

/**
 * Two to four figures that belong together on one card, split by hairlines, as HeroUI Pro's
 * KPIGroup sets them (decision 1015): one surface instead of a card each, so the figures get the
 * width the cards' own margins took. Two or three sit side by side; four, two by two. Each cell
 * opens its detail where it has one.
 */
export function StatGroup({ items }: StatGroupProps) {
  const perRow = items.length === 4 ? 2 : items.length;
  const rows = Array.from({ length: Math.ceil(items.length / perRow) }, (_, index) =>
    items.slice(index * perRow, (index + 1) * perRow),
  );

  return (
    <Card className="p-0">
      {rows.map((row, rowIndex) => (
        <View key={row.map(({ label }) => label).join()}>
          {rowIndex > 0 && <Separator className="mx-4" />}
          <View className="flex-row">
            {row.map((item, index) => (
              <View className="flex-1 flex-row" key={item.label}>
                {index > 0 && (
                  <View className="my-4 bg-separator" style={{ width: StyleSheet.hairlineWidth }} />
                )}
                <StatCell {...item} />
              </View>
            ))}
          </View>
        </View>
      ))}
    </Card>
  );
}

/** One cell of a group: its label, its value with its trend, and its days along the foot. */
function StatCell({
  label,
  value,
  icon,
  change,
  series,
  onPress,
  accessibilityLabel,
}: StatGroupItem) {
  const body = (
    <View className="flex-1 gap-2 p-4">
      <StatHeader icon={icon} label={label} />
      <StatValue change={change} isHero={false} value={value} />
      {series && series.length > 1 && (
        <View className="mt-auto">
          <Sparkline height={24} series={series} tone={trendTone(change)} />
        </View>
      )}
    </View>
  );

  if (!onPress) {
    return (
      <View accessibilityLabel={accessibilityLabel} accessible className="flex-1">
        {body}
      </View>
    );
  }

  return (
    <PressableFeedback
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      animation={false}
      className="flex-1"
      onPress={onPress}
    >
      <PressableFeedback.Highlight />
      {body}
    </PressableFeedback>
  );
}

type HeadlineFigureProps = {
  label: string;
  value: string;
  change?: Change | null;
  /** Under the value: what it's measured against, or for how long. */
  footnote?: string;
  /** The footnote's colour, where it warns, such as money owed. */
  footnoteTone?: 'muted' | 'warning' | 'danger';
  /** Where the figure's detail lives, such as Money for revenue. */
  onPress?: () => void;
  /** The figure in words: label, value and change. */
  accessibilityLabel: string;
};

/**
 * A page's headline figure on the page's own ground, not in a card (decision 1015): the label
 * small, the value large in tabular figures with its trend beside it, and its footnote, as a
 * banking app shows a balance. One a page, at its top.
 */
export function HeadlineFigure({
  label,
  value,
  change,
  footnote,
  footnoteTone = 'muted',
  onPress,
  accessibilityLabel,
}: HeadlineFigureProps) {
  return (
    <PressableFeedback
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={onPress ? 'button' : undefined}
      accessible
      animation={onPress ? { scale: { value: 0.98 } } : false}
      className="gap-1 self-start"
      isDisabled={!onPress}
      onPress={onPress}
    >
      <Text className="text-sm font-medium text-muted">{label}</Text>
      <View className="flex-row items-end gap-2">
        <Figure className="text-4xl font-bold text-foreground tabular-nums" value={value} />
        {change && (
          <View className="pb-1.5">
            <TrendChip change={change} />
          </View>
        )}
      </View>
      {footnote !== undefined && (
        <Text
          className={cn(
            'text-sm',
            footnoteTone === 'warning'
              ? 'text-warning'
              : footnoteTone === 'danger'
                ? 'text-danger'
                : 'text-muted',
          )}
        >
          {footnote}
        </Text>
      )}
    </PressableFeedback>
  );
}
