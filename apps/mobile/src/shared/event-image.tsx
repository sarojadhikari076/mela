import { ArtworkPoster } from '@mela/native/ui/artwork-poster';
import { Image } from 'expo-image';
import { cn } from 'heroui-native';
import { useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { coverSources } from './cover-sources';

type EventImageProps = {
  url: string | null;
  /** The frame's shape and corners; the image fills it. */
  className?: string;
  /** Read out where the image itself says something, such as an organiser's logo. */
  label?: string;
  /** Shown first on the page, so it loads before the rest. */
  isPriority?: boolean;
  /** A size worked out from the screen, such as a hero's. */
  style?: StyleProp<ViewStyle>;
  /** An event's, drawn as the storefront's poster when it has no cover (decision 1054). */
  poster?: { seed: string; name?: string };
};

/**
 * An event's artwork, cached on disk, fading in over the theme's neutral fill (doc 23's stack).
 * With no cover, or when even the stored file won't load, an event's frame shows its poster in its
 * own colours, as the storefront's does, and a logo's keeps the fill: a card never shows a broken
 * image. If the resizer is down, the stored file is asked for instead.
 */
export function EventImage({
  url,
  className,
  label,
  isPriority = false,
  style,
  poster,
}: EventImageProps) {
  const [isOriginal, setIsOriginal] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  return (
    <View
      className={cn('overflow-hidden bg-default', className)}
      style={[{ borderCurve: 'continuous' }, style]}
    >
      {poster !== undefined && (url === null || hasFailed) && (
        <ArtworkPoster name={poster.name} seed={poster.seed} />
      )}
      {url !== null && !hasFailed && (
        <Image
          accessibilityIgnoresInvertColors
          accessibilityLabel={label}
          accessible={label !== undefined}
          cachePolicy="memory-disk"
          contentFit="cover"
          onError={() => {
            if (isOriginal) {
              setHasFailed(true);
            } else {
              setIsOriginal(true);
            }
          }}
          priority={isPriority ? 'high' : 'normal'}
          recyclingKey={url}
          source={isOriginal ? { uri: url } : coverSources(url)}
          style={{ flex: 1 }}
          transition={180}
        />
      )}
    </View>
  );
}
