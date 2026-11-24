import { Card, SkeletonGroup } from 'heroui-native';
import type { ReactNode } from 'react';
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
              ? 'min-h-12 flex-row items-center gap-3 py-2'
              : 'min-h-12 flex-row items-center gap-3 px-4 py-2'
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

type BonesProps = { className?: string; children: ReactNode };

/** Bones a screen reader never reaches: it hears the busy state instead. */
function Bones({ className, children }: BonesProps) {
  return (
    <SkeletonGroup
      accessibilityElementsHidden
      className={className}
      importantForAccessibility="no-hide-descendants"
      isLoading
    >
      {children}
    </SkeletonGroup>
  );
}

/**
 * A pushed page before it arrives, in its shape (decision 1080): the state chip, the title and
 * its facts line, the page's figure on a card, then a section's heading over its rows, so a
 * booking, an order or an issue lands where its bones were rather than over a list's.
 */
export function DetailSkeleton() {
  return (
    <Bones className="gap-6">
      <View className="gap-2.5">
        <SkeletonGroup.Item className="h-5 w-20 rounded-full" />
        <SkeletonGroup.Item className="h-7 w-3/4 rounded-lg" />
        <SkeletonGroup.Item className="h-3.5 w-1/2 rounded-full" />
      </View>
      <Card className="gap-3 p-4">
        <SkeletonGroup.Item className="h-3 w-16 rounded-full" />
        <SkeletonGroup.Item className="h-8 w-40 rounded-lg" />
        <SkeletonGroup.Item className="h-2 w-full rounded-full" />
      </Card>
      <View className="gap-3">
        <SkeletonGroup.Item className="h-4 w-28 rounded-full" />
        {[0, 1, 2].map((row) => (
          <View className="min-h-[48px] flex-row items-center gap-3" key={row}>
            <View className="flex-1 gap-2">
              <SkeletonGroup.Item className="h-3.5 w-3/5 rounded-full" />
              <SkeletonGroup.Item className="h-3 w-2/5 rounded-full" />
            </View>
            <SkeletonGroup.Item className="h-3.5 w-16 rounded-full" />
          </View>
        ))}
      </View>
    </Bones>
  );
}

type FormSkeletonProps = {
  /** The rows of each group, in order: [4, 3] is a card of four over a card of three. */
  groups?: readonly number[];
};

/**
 * A form before what it edits arrives (decision 1080): its groups' cards, each row a label at the
 * start and its answer at the end, as the form will draw them.
 */
export function FormSkeleton({ groups = [3, 2] }: FormSkeletonProps) {
  return (
    <Bones className="gap-5">
      {groups.map((rows, group) => (
        <View className="gap-1.5" key={group}>
          {group > 0 && <SkeletonGroup.Item className="mx-1 h-3 w-20 rounded-full" />}
          <Card className="p-0">
            {Array.from({ length: rows }, (_, row) => (
              <View className="min-h-12 flex-row items-center justify-between px-4" key={row}>
                <SkeletonGroup.Item className="h-3.5 w-24 rounded-full" />
                <SkeletonGroup.Item className="h-3.5 w-20 rounded-full" />
              </View>
            ))}
          </Card>
        </View>
      ))}
    </Bones>
  );
}

/** A rail of posters before they arrive: three cards, the third cut by the screen's edge. */
export function PostersSkeleton() {
  return (
    <Bones className="flex-row gap-3">
      {[0, 1, 2].map((card) => (
        <View className="w-60 gap-2" key={card}>
          <SkeletonGroup.Item className="aspect-video w-full rounded-2xl" />
          <SkeletonGroup.Item className="h-4 w-4/5 rounded-full" />
          <SkeletonGroup.Item className="h-3 w-1/2 rounded-full" />
        </View>
      ))}
    </Bones>
  );
}

/**
 * An event's page before it arrives: the poster, the title and the day, the place, and the
 * price's bar at the foot, where each will land.
 */
export function HeroSkeleton() {
  return (
    <Bones className="gap-5">
      <SkeletonGroup.Item className="aspect-[4/3] w-full rounded-3xl" />
      <View className="gap-2.5">
        <SkeletonGroup.Item className="h-8 w-4/5 rounded-lg" />
        <SkeletonGroup.Item className="h-4 w-1/2 rounded-full" />
      </View>
      {[0, 1].map((row) => (
        <View className="flex-row items-center gap-3" key={row}>
          <SkeletonGroup.Item className="size-10 rounded-xl" />
          <View className="flex-1 gap-2">
            <SkeletonGroup.Item className="h-3.5 w-2/3 rounded-full" />
            <SkeletonGroup.Item className="h-3 w-1/3 rounded-full" />
          </View>
        </View>
      ))}
      <SkeletonGroup.Item className="h-12 w-full rounded-full" />
    </Bones>
  );
}

/** A ticket before it arrives: its code's square, centred, with its name and holder under it. */
export function TicketSkeleton() {
  return (
    <Bones className="items-center gap-4">
      <Card className="w-full items-center gap-4 p-6">
        <SkeletonGroup.Item className="size-56 rounded-2xl" />
        <SkeletonGroup.Item className="h-4 w-40 rounded-full" />
        <SkeletonGroup.Item className="h-3 w-28 rounded-full" />
      </Card>
    </Bones>
  );
}

/** A month before its days arrive: its title and a grid of day circles, a week to a row. */
export function CalendarSkeleton() {
  return (
    <Bones className="gap-3">
      <View className="flex-row items-center justify-between">
        <SkeletonGroup.Item className="h-5 w-36 rounded-full" />
        <SkeletonGroup.Item className="h-8 w-20 rounded-full" />
      </View>
      <Card className="gap-3 p-4">
        {[0, 1, 2, 3, 4].map((week) => (
          <View className="flex-row justify-between" key={week}>
            {[0, 1, 2, 3, 4, 5, 6].map((day) => (
              <SkeletonGroup.Item className="size-9 rounded-full" key={day} />
            ))}
          </View>
        ))}
      </Card>
    </Bones>
  );
}

/** A conversation before it arrives: messages from either side, as bubbles of their own widths. */
export function ThreadSkeleton() {
  return (
    <Bones className="gap-3">
      {['w-3/5 self-start', 'w-1/2 self-end', 'w-2/3 self-start'].map((place) => (
        <SkeletonGroup.Item className={`h-14 rounded-2xl ${place}`} key={place} />
      ))}
    </Bones>
  );
}
