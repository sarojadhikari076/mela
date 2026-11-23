import type { ArtworkStop } from '@mela/contracts';

/** sRGB's transfer curve, from a linear channel to the 0 to 255 a hex colour holds. */
function channel(linear: number): string {
  const clamped = Math.min(1, Math.max(0, linear));
  const encoded = clamped <= 0.003_130_8 ? 12.92 * clamped : 1.055 * clamped ** (1 / 2.4) - 0.055;

  return Math.round(encoded * 255)
    .toString(16)
    .padStart(2, '0');
}

/**
 * An OKLCH colour as the hex React Native's SVG takes, by Björn Ottosson's published matrices, so
 * an event's stand-in artwork in Mela is the storefront's own two colours (decision 1054).
 */
export function oklchHex({ lightness, chroma, hue }: ArtworkStop): string {
  const radians = (hue * Math.PI) / 180;
  const a = chroma * Math.cos(radians);
  const b = chroma * Math.sin(radians);
  const l = (lightness + 0.396_337_777_4 * a + 0.215_803_757_3 * b) ** 3;
  const m = (lightness - 0.105_561_345_8 * a - 0.063_854_172_8 * b) ** 3;
  const s = (lightness - 0.089_484_177_5 * a - 1.291_485_548 * b) ** 3;

  return `#${channel(4.076_741_662_1 * l - 3.307_711_591_3 * m + 0.230_969_929_2 * s)}${channel(
    -1.268_438_004_6 * l + 2.609_757_401_1 * m - 0.341_319_396_5 * s,
  )}${channel(-0.004_196_086_3 * l - 0.703_418_614_7 * m + 1.707_614_701 * s)}`;
}
