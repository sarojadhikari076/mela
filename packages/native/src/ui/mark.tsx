import { BRAND_COLOURS, CANOPY_PATHS } from '@mela/contracts';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

/**
 * Marigold is never a fill on a light surface (doc 04), so the mark sits on an ink tile in both
 * themes, as the app icon is the same two colours the other way round.
 */
const { marigold: MARIGOLD, ink: INK } = BRAND_COLOURS;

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
        {CANOPY_PATHS.map((path) => (
          <Path d={path} key={path} />
        ))}
      </Svg>
    </View>
  );
}
