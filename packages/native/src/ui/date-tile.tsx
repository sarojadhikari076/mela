import { cn } from 'heroui-native';
import { View } from 'react-native';

import { Text } from '../text';

type DateTileProps = {
  /** The month, short: "Nov", or "मंसिर". */
  month: string;
  /** The day of the month, in the reader's digits. */
  day: string;
  /** Today's, or one happening now, in the accent. */
  isHighlighted?: boolean;
};

/**
 * A day as a calendar leaf, leading an event's or a function's row: the month small over the day
 * large, so a list of them reads down its left edge like a diary. The row says the full date for
 * screen readers.
 */
export function DateTile({ month, day, isHighlighted = false }: DateTileProps) {
  return (
    <View
      accessibilityElementsHidden
      className={cn(
        'h-11 w-9 items-center justify-center rounded-[10px]',
        isHighlighted ? 'bg-accent' : 'bg-default',
      )}
      importantForAccessibility="no-hide-descendants"
      style={{ borderCurve: 'continuous' }}
    >
      <Text
        className={cn(
          'text-[10px] font-semibold leading-tight',
          isHighlighted ? 'text-accent-foreground' : 'text-accent',
        )}
        numberOfLines={1}
      >
        {month}
      </Text>
      <Text
        className={cn(
          'text-base font-bold leading-tight tabular-nums',
          isHighlighted ? 'text-accent-foreground' : 'text-foreground',
        )}
      >
        {day}
      </Text>
    </View>
  );
}
