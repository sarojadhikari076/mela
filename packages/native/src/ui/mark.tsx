import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

/**
 * The canopy's full master, as `CanopyMark` in `packages/ui/src/logo.tsx` draws it in its 64-unit
 * box: the roof, the valance with its eight ticket bites, and the two poles (doc 04's lockup).
 */
const ROOF = 'M6 36L19 16L32 29L45 16L58 36Z';
const VALANCE = `M2 36H62V43${'a3.75 3.75 0 0 0-7.5 0'.repeat(8)}Z`;
/** The poles, 6.5 by 16 at x 6 and 51.5, corners of 1, as paths: a rect's `x` is deprecated. */
const POLES = [
  'M7 43h4.5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V44a1 1 0 0 1 1-1Z',
  'M52.5 43H57a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4.5a1 1 0 0 1-1-1V44a1 1 0 0 1 1-1Z',
] as const;

/**
 * `--brand-marigold` and `--brand-marigold-ink` from `packages/ui/theme.css`, as hex. Marigold is
 * never a fill on a light surface (doc 04), so the mark sits on an ink tile in both themes, as the
 * app icon is the same two colours the other way round.
 */
const MARIGOLD = '#f8a300';
const INK = '#171008';

/**
 * Mela's mark over the sign-in, the brand's two colours on a tile the size of a large icon, its
 * corners continuous as the app icon's are. Decorative: the heading under it names the app.
 */
export function MelaMark() {
  return (
    <View
      accessibilityElementsHidden
      className="size-16 items-center justify-center rounded-[18px]"
      importantForAccessibility="no-hide-descendants"
      style={{ backgroundColor: INK, borderCurve: 'continuous' }}
    >
      <Svg fill={MARIGOLD} height={44} viewBox="0 0 64 64" width={44}>
        <Path d={ROOF} />
        <Path d={VALANCE} />
        {POLES.map((pole) => (
          <Path d={pole} key={pole} />
        ))}
      </Svg>
    </View>
  );
}
