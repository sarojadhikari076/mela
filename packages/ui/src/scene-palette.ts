import { Color } from 'three';

/**
 * Reading the page's own palette into a scene. Imported by the scenes alone, never by the
 * components that decide whether to load one: it pulls three.js in with it (`scene-support`).
 */

/**
 * The colour exactly as the page computes it. `theme.css` writes the palette in OKLCH, which
 * three.js cannot parse and which two engines do not serialise the same way, so rather than
 * reimplementing the colour maths we ask the only thing that already knows: a canvas, which
 * accepts any CSS colour and hands back sRGB bytes. One pixel, once, at start-up.
 */
export function resolveColour(host: HTMLElement, variable: string, fallback: string): Color {
  const authored = getComputedStyle(host).getPropertyValue(variable).trim();
  const context = document.createElement('canvas').getContext('2d');

  if (!context) {
    return new Color(fallback);
  }

  context.fillStyle = fallback;
  // An unparseable value leaves `fillStyle` at the fallback, so a palette change cannot blank it.
  context.fillStyle = authored;
  context.fillRect(0, 0, 1, 1);

  const [red = 0, green = 0, blue = 0] = context.getImageData(0, 0, 1, 1).data;

  return new Color().setRGB(red / 255, green / 255, blue / 255);
}

/**
 * Whether the page this scene sits on is the light one. The same mark reads far louder on white
 * than on near-black, so each scene shows less of itself on a light page rather than carrying a
 * second palette to keep in step.
 */
export function isLightPage(background: Color): boolean {
  return background.getHSL({ h: 0, s: 0, l: 0 }).l > 0.5;
}
