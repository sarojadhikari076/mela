import { cn } from 'heroui-native';
import { View } from 'react-native';

import { Text } from '../text';

type SumLineProps = { label: string; value: string; isStrong?: boolean; isDanger?: boolean };

/**
 * A sum beside its word, the figure in tabular digits at the end: a booking's money in Mela
 * Business, and a family's in Mela.
 */
export function SumLine({ label, value, isStrong = false, isDanger = false }: SumLineProps) {
  return (
    <View className="flex-row items-baseline justify-between gap-3">
      <Text
        className={cn(
          'flex-1',
          isStrong ? 'text-base font-semibold text-foreground' : 'text-sm text-muted',
        )}
      >
        {label}
      </Text>
      <Text
        className={cn(
          'tabular-nums',
          isStrong ? 'text-base font-semibold' : 'text-sm font-medium',
          isDanger ? 'text-danger' : 'text-foreground',
        )}
      >
        {value}
      </Text>
    </View>
  );
}
