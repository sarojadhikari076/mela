import { Card, Chip, cn, PressableFeedback } from 'heroui-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Text } from '../text';

import { Sparkline } from './charts';
import { Icon, type IconName } from './icon';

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
        <Text
          adjustsFontSizeToFit
          className={cn(
            'shrink text-foreground tabular-nums',
            isHero ? 'text-4xl font-bold' : 'text-2xl font-semibold',
          )}
          numberOfLines={1}
        >
          {value}
        </Text>
        {change && (
          <View className={isHero ? 'pb-2' : 'pb-1'}>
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
    <Card className={cn('flex-1 gap-3', isHero ? 'p-5' : 'p-4')}>
      <StatHeader icon={icon} label={label} />
      <StatValue change={change} footnote={footnote} isHero={isHero} value={value} />
      {children}
      {series && series.length > 1 && (
        // Along the card's foot, so two cards side by side end level whatever their labels.
        <View className="mt-auto">
          <Sparkline height={isHero ? 56 : 32} series={series} tone={trendTone(change)} />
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
