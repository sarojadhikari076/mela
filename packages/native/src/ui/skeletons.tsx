import { Card, SkeletonGroup } from 'heroui-native';
import { View } from 'react-native';

type RowsSkeletonProps = {
  /** How many rows to draw: about what the list will hold on its first screen. */
  rows?: number;
  /** A leading tile, where the rows will have one. */
  hasLeading?: boolean;
  /** The plain look's rows, on the page's own ground rather than a card. */
  isPlain?: boolean;
};

/**
 * A list's rows before they arrive, in the shape they'll take (doc 04: "skeletons that match the
 * layout"), so the screen doesn't jump when they land. Hidden from screen readers, which hear the
 * busy state instead.
 */
export function RowsSkeleton({ rows = 4, hasLeading = true, isPlain = false }: RowsSkeletonProps) {
  const body = (
    <SkeletonGroup className="gap-0" isLoading>
      {Array.from({ length: rows }, (_, index) => (
        <View
          className={
            isPlain
              ? 'min-h-16 flex-row items-center gap-3 py-3'
              : 'min-h-16 flex-row items-center gap-3 px-4 py-3'
          }
          key={index}
        >
          {hasLeading && <SkeletonGroup.Item className="size-10 rounded-xl" />}
          <View className="flex-1 gap-2">
            <SkeletonGroup.Item className="h-3.5 w-3/5 rounded-full" />
            <SkeletonGroup.Item className="h-3 w-2/5 rounded-full" />
          </View>
          <SkeletonGroup.Item className="h-3.5 w-14 rounded-full" />
        </View>
      ))}
    </SkeletonGroup>
  );

  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {isPlain ? body : <Card className="p-0">{body}</Card>}
    </View>
  );
}

type StatsSkeletonProps = { hasHero?: boolean; count?: number };

/** A page's figures before they arrive: the headline card and the pair under it. */
export function StatsSkeleton({ hasHero = true, count = 2 }: StatsSkeletonProps) {
  return (
    <SkeletonGroup
      accessibilityElementsHidden
      className="flex-row flex-wrap gap-3"
      importantForAccessibility="no-hide-descendants"
      isLoading
    >
      {hasHero && (
        <Card className="w-full gap-3 p-5">
          <SkeletonGroup.Item className="h-3.5 w-24 rounded-full" />
          <SkeletonGroup.Item className="h-9 w-48 rounded-lg" />
          <SkeletonGroup.Item className="h-14 w-full rounded-xl" />
        </Card>
      )}
      {Array.from({ length: count }, (_, index) => (
        <Card className="min-w-[44%] flex-1 gap-3 p-4" key={index}>
          <SkeletonGroup.Item className="h-3.5 w-20 rounded-full" />
          <SkeletonGroup.Item className="h-7 w-16 rounded-lg" />
          <SkeletonGroup.Item className="h-8 w-full rounded-lg" />
        </Card>
      ))}
    </SkeletonGroup>
  );
}
