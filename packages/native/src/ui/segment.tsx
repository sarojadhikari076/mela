import * as Haptics from 'expo-haptics';
import { cn, PressableFeedback, Tabs } from 'heroui-native';
import { ScrollView, View } from 'react-native';

import { Text } from '../text';

export type Option<Value extends string | number> = {
  value: Value;
  label: string;
  /** A count beside the label, such as how many orders are waiting. */
  count?: number;
};

type SegmentProps<Value extends string | number> = {
  /** What the choice is of, for VoiceOver and TalkBack. */
  label: string;
  value: Value;
  options: readonly Option<Value>[];
  onChange: (value: Value) => void;
};

/**
 * Two to four answers that change what the screen shows, such as a range of days: HeroUI Native's
 * Tabs in its primary style, a pill sliding to the one chosen, the way iOS's segmented control
 * does (decision 1015). A tick of the phone as it moves.
 */
export function Segment<Value extends string | number>({
  label,
  value,
  options,
  onChange,
}: SegmentProps<Value>) {
  return (
    <Tabs
      onValueChange={(next) => {
        const chosen = options.find((option) => String(option.value) === next);

        if (chosen && chosen.value !== value) {
          void Haptics.selectionAsync();
          onChange(chosen.value);
        }
      }}
      value={String(value)}
      variant="primary"
    >
      <Tabs.List accessibilityLabel={label} className="w-full">
        <Tabs.Indicator />
        {options.map((option) => (
          <Tabs.Trigger className="flex-1" key={String(option.value)} value={String(option.value)}>
            <Tabs.Label>{option.label}</Tabs.Label>
          </Tabs.Trigger>
        ))}
      </Tabs.List>
    </Tabs>
  );
}

/**
 * Filters over a list, such as an event's status: pills in a row that scrolls sideways under the
 * page's edges rather than wrapping onto a second line, the one chosen in the text colour so it
 * reads as chosen in either theme without borrowing the accent, which means "press this".
 */
export function FilterBar<Value extends string | number>({
  label,
  value,
  options,
  onChange,
}: SegmentProps<Value>) {
  return (
    <ScrollView
      accessibilityLabel={label}
      accessibilityRole="tablist"
      className="-mx-5"
      contentContainerClassName="gap-2 px-5"
      horizontal
      showsHorizontalScrollIndicator={false}
    >
      {options.map((option) => {
        const isChosen = option.value === value;

        return (
          <PressableFeedback
            accessibilityRole="tab"
            accessibilityState={{ selected: isChosen }}
            animation={{ scale: { value: 0.96 } }}
            className={cn(
              'h-9 flex-row items-center gap-1.5 rounded-full px-4',
              isChosen ? 'bg-foreground' : 'bg-default',
            )}
            key={String(option.value)}
            onPress={() => {
              if (!isChosen) {
                void Haptics.selectionAsync();
                onChange(option.value);
              }
            }}
          >
            <Text
              className={cn(
                'text-sm font-medium',
                isChosen ? 'text-background' : 'text-default-foreground',
              )}
            >
              {option.label}
            </Text>
            {option.count !== undefined && option.count > 0 && (
              <View
                className={cn(
                  'min-w-5 items-center rounded-full px-1.5',
                  isChosen ? 'bg-background/20' : 'bg-foreground/10',
                )}
              >
                <Text
                  className={cn(
                    'text-xs font-semibold tabular-nums',
                    isChosen ? 'text-background' : 'text-default-foreground',
                  )}
                >
                  {option.count}
                </Text>
              </View>
            )}
          </PressableFeedback>
        );
      })}
    </ScrollView>
  );
}
