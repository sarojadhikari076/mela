import { create } from 'qrcode';
import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

/** The quiet zone round the code, in modules: the storefront's, which every door reads (doc 07). */
const QUIET = 2;

/** Every dark module as one path, so a code of any size draws as a single shape. */
function pathOf(size: number, isDark: (index: number) => boolean): string {
  let path = '';

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (isDark(y * size + x)) {
        path += `M${String(x + QUIET)} ${String(y + QUIET)}h1v1h-1z`;
      }
    }
  }

  return path;
}

type TicketQrProps = {
  /** The ticket's signed credential, as the API issued it. */
  value: string;
  /** The code's width on screen, in points. */
  size: number;
  label: string;
};

/**
 * A ticket's QR code as a door reads it: black on white whatever the theme, at the storefront's
 * error correction and quiet zone, so the same scanner reads a phone's and a printout's alike
 * (decision 1005). Drawn from the credential on the phone, so it shows with no signal.
 */
export function TicketQr({ value, size, label }: TicketQrProps) {
  const { modules } = create(value, { errorCorrectionLevel: 'M' });
  const total = modules.size + QUIET * 2;

  return (
    <View accessibilityLabel={label} accessibilityRole="image" accessible>
      <Svg height={size} viewBox={`0 0 ${String(total)} ${String(total)}`} width={size}>
        <Rect fill="#ffffff" height={total} width={total} />
        <Path d={pathOf(modules.size, (index) => modules.data[index] === 1)} fill="#000000" />
      </Svg>
    </View>
  );
}
