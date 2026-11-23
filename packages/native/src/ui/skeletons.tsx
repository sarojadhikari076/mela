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
              ? 'min-h-[52px] flex-row items-center gap-3 py-2.5'
              : 'min-h-[52px] flex-row items-center gap-3 px-4 py-2.5'
          }
          key={index}
        >
          {hasLeading && <SkeletonGroup.Item className="size-9 rounded-[10px]" />}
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

/**
 * A page's figures before they arrive, in their shape (decision 1015): the headline figure on the
 * page's own ground with its chart under it, then the pair that share a card.
 */
export function StatsSkeleton() {
  return (
    <SkeletonGroup
      accessibilityElementsHidden
      className="gap-5"
      importantForAccessibility="no-hide-descendants"
      isLoading
    >
      <View className="gap-2">
        <SkeletonGroup.Item className="h-3 w-20 rounded-full" />
        <SkeletonGroup.Item className="h-8 w-44 rounded-lg" />
        <SkeletonGroup.Item className="mt-2 h-28 w-full rounded-xl" />
      </View>
      <Card className="flex-row gap-4 p-4">
        {[0, 1].map((cell) => (
          <View className="flex-1 gap-2" key={cell}>
            <SkeletonGroup.Item className="h-3 w-16 rounded-full" />
            <SkeletonGroup.Item className="h-6 w-12 rounded-md" />
            <SkeletonGroup.Item className="h-6 w-full rounded-md" />
          </View>
        ))}
      </Card>
    </SkeletonGroup>
  );
}
