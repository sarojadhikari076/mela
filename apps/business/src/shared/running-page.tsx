import { SCROLLS_BELOW_HEADER, Screen } from '@mela/native/screen';
import { ErrorState } from '@mela/native/ui/empty-state';
import { Reveal } from '@mela/native/ui/reveal';
import { DetailSkeleton } from '@mela/native/ui/skeletons';
import { useThemeColor } from 'heroui-native';
import type { ReactNode } from 'react';
import { RefreshControl, ScrollView } from 'react-native';

type RunningPageProps = {
  /** Whether what the page needs has come, so it shows; until then its rows' shape, or why not. */
  isLoaded: boolean;
  failed: boolean;
  /** What it says when it couldn't be read, and its button. */
  words: { failed: string; retry: string };
  onRetry: () => void;
  isRefreshing: boolean;
  onRefresh: () => void;
  /** What shows while it's read, in the shape of what's coming: a detail page's by default. */
  skeleton?: ReactNode;
  children: ReactNode;
};

/**
 * A page pushed onto a tab, under the bar (doc 23's M5, decision 1015): the page margins and the
 * gap between sections every tab keeps, its parts arriving as it opens, read again on a pull. It
 * says so when it couldn't be read, with a way to try again, and shows its rows' shape before.
 */
export function RunningPage({
  isLoaded,
  failed,
  words,
  onRetry,
  isRefreshing,
  onRefresh,
  skeleton = <DetailSkeleton />,
  children,
}: RunningPageProps) {
  const accent = useThemeColor('accent');

  return (
    <Screen edges={SCROLLS_BELOW_HEADER}>
      <ScrollView
        contentContainerClassName="grow px-5 pb-3 pt-3"
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={
          <RefreshControl
            colors={[accent]}
            onRefresh={onRefresh}
            refreshing={isRefreshing}
            tintColor={accent}
          />
        }
      >
        {isLoaded ? (
          <Reveal className="grow gap-5">{children}</Reveal>
        ) : failed ? (
          <ErrorState onRetry={onRetry} retry={words.retry} title={words.failed} />
        ) : (
          skeleton
        )}
      </ScrollView>
    </Screen>
  );
}
