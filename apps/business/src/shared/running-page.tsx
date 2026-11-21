import { BELOW_HEADER, Screen } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import { Button, Spinner, useThemeColor } from 'heroui-native';
import type { ReactNode } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';

type RunningPageProps = {
  /** Whether what the page needs has come, so it shows; until then a spinner, or why not. */
  isLoaded: boolean;
  failed: boolean;
  /** What it says when it couldn't be read, and its button. */
  words: { failed: string; retry: string };
  onRetry: () => void;
  isRefreshing: boolean;
  onRefresh: () => void;
  children: ReactNode;
};

/**
 * A page that runs part of an event, under the bar (doc 23's M5): the door, the box office. It
 * reads again on a pull, and says so when it couldn't be read, with a way to try again.
 */
export function RunningPage({
  isLoaded,
  failed,
  words,
  onRetry,
  isRefreshing,
  onRefresh,
  children,
}: RunningPageProps) {
  const accent = useThemeColor('accent');

  return (
    <Screen edges={BELOW_HEADER}>
      <ScrollView
        contentContainerClassName="gap-8 p-6"
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={
          <RefreshControl colors={[accent]} onRefresh={onRefresh} refreshing={isRefreshing} />
        }
      >
        {isLoaded ? (
          children
        ) : failed ? (
          <View className="gap-3">
            <Text className="text-base text-foreground">{words.failed}</Text>
            <Button className="self-start" onPress={onRetry} variant="secondary">
              {words.retry}
            </Button>
          </View>
        ) : (
          <Spinner />
        )}
      </ScrollView>
    </Screen>
  );
}
