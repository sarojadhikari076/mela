import { useThemeColor } from 'heroui-native';
import Svg, { Path } from 'react-native-svg';

type ChevronProps = { direction: 'down' | 'left' | 'right'; size?: number };

const PATHS = { down: 'M4 6l4 4 4-4', left: 'M10 4l-4 4 4 4', right: 'M6 4l4 4-4 4' } as const;

/** A small chevron in the muted text colour: what a row or a menu opens. Decorative. */
export function Chevron({ direction, size = 14 }: ChevronProps) {
  const muted = useThemeColor('muted');

  return (
    <Svg
      accessibilityElementsHidden
      fill="none"
      height={size}
      importantForAccessibility="no-hide-descendants"
      viewBox="0 0 16 16"
      width={size}
    >
      <Path
        d={PATHS[direction]}
        stroke={muted}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.75}
      />
    </Svg>
  );
}
