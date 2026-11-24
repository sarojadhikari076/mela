import * as Haptics from 'expo-haptics';
import { cn, PressableFeedback, Tabs } from 'heroui-native';
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import { Text } from '../text';

import { Icon, type IconName } from './icon';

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
          // 36 points a segment, 42 with the track: a thumb's target, as iOS 26's own (1082).
          <Tabs.Trigger
            className="min-h-9 flex-1 py-1.5"
            key={String(option.value)}
            value={String(option.value)}
          >
            {/* One line, a little smaller if it must, rather than wrapping inside a form's card. */}
            <Tabs.Label
              adjustsFontSizeToFit
              className="text-sm font-medium"
              minimumFontScale={0.8}
              numberOfLines={1}
            >
              {option.label}
            </Tabs.Label>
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
  leading,
}: SegmentProps<Value> & {
  /** Before the pills, in the same row: a filter of another kind, such as `TogglePill`. */
  leading?: ReactNode;
}) {
  return (
    <ScrollView
      accessibilityLabel={label}
      accessibilityRole="tablist"
      className="-mx-5"
      contentContainerClassName="gap-2 px-5"
      horizontal
      showsHorizontalScrollIndicator={false}
    >
      {leading}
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

type TogglePillProps = {
  label: string;
  icon: IconName;
  isOn: boolean;
  onToggle: (isOn: boolean) => void;
};

/**
 * A filter that is on or off, as a pill beside the others rather than a switch on a row of its
 * own (decision 1015): its mark in the warning colour, and the pill filled amber, while it's on.
 */
export function TogglePill({ label, icon, isOn, onToggle }: TogglePillProps) {
  return (
    <PressableFeedback
      accessibilityLabel={label}
      accessibilityRole="switch"
      accessibilityState={{ checked: isOn }}
      animation={{ scale: { value: 0.96 } }}
      className={cn(
        'h-9 flex-row items-center gap-1.5 rounded-full px-4',
        isOn ? 'bg-warning-soft' : 'bg-default',
      )}
      onPress={() => {
        void Haptics.selectionAsync();
        onToggle(!isOn);
      }}
    >
      <Icon name={icon} size={14} tone={isOn ? 'warning' : 'muted'} weight="semibold" />
      <Text
        className={cn(
          'text-sm font-medium',
          isOn ? 'text-warning-soft-foreground' : 'text-default-foreground',
        )}
      >
        {label}
      </Text>
    </PressableFeedback>
  );
}
