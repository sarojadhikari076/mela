import { View } from 'react-native';

import { Text } from '../text';

type TimeTileProps = { start: string; end?: string };

/**
 * When a function or a shift runs, leading its row as a calendar's agenda does (decision 1015):
 * when it starts in the body's weight, when it ends under it in the muted colour, in tabular
 * figures so a day's rows line up.
 */
export function TimeTile({ start, end }: TimeTileProps) {
  return (
    <View className="w-11">
      <Text className="text-sm font-semibold text-foreground tabular-nums">{start}</Text>
      {end !== undefined && <Text className="text-sm text-muted tabular-nums">{end}</Text>}
    </View>
  );
}
