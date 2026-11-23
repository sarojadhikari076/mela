import { artworkStops } from '@mela/contracts';
import { useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Text } from '../text';

import { oklchHex } from './artwork-colour';

/** Narrower than this, the name would be too small to read, so the colours stand alone. */
const NAMED_FROM = 160;

type ArtworkPosterProps = {
  /** The event's id, which picks its colours, as on the storefront. */
  seed: string;
  /** Set as the poster's type where there's room; left out where the name is right beside it. */
  name?: string;
};

/**
 * An event with no artwork, as the storefront draws it (decisions 786 and 1054): its two colours
 * from its id, light to deep at 135 degrees, and on a wide frame its name in white under a dark
 * scrim, so a shelf of events without covers reads as a line-up rather than grey boxes. Fills the
 * frame it's put in; decorative, as the name is said beside it.
 */
export function ArtworkPoster({ seed, name }: ArtworkPosterProps) {
  const [width, setWidth] = useState(0);
  const [from, to] = artworkStops(seed).map(oklchHex);
  // One SVG's gradient ids are global on some platforms, so each poster names its own.
  const id = useId().replaceAll(/\W/g, '');
  const isNamed = name !== undefined && name !== '' && width >= NAMED_FROM;
  const size = Math.round(Math.min(24, width * 0.1));

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={({ nativeEvent }) => {
        setWidth(nativeEvent.layout.width);
      }}
      style={StyleSheet.absoluteFill}
    >
      <Svg height="100%" preserveAspectRatio="none" viewBox="0 0 1 1" width="100%">
        <Defs>
          <LinearGradient id={`art${id}`} x1="0" x2="1" y1="0" y2="1">
            <Stop offset="0" stopColor={from} />
            <Stop offset="1" stopColor={to} />
          </LinearGradient>
          <LinearGradient id={`scrim${id}`} x1="0" x2="0" y1="1" y2="0">
            <Stop offset="0" stopColor="#000000" stopOpacity={0.6} />
            <Stop offset="0.5" stopColor="#000000" stopOpacity={0.1} />
            <Stop offset="1" stopColor="#000000" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect fill={`url(#art${id})`} height="1" width="1" />
        {isNamed && <Rect fill={`url(#scrim${id})`} height="1" width="1" />}
      </Svg>
      {isNamed && (
        <Text
          className="absolute bottom-4 left-4 right-4 font-bold uppercase text-white"
          numberOfLines={3}
          style={{ fontSize: size, lineHeight: Math.round(size * 1.15) }}
        >
          {name}
        </Text>
      )}
    </View>
  );
}
