const HUE_RANGE = 220;

/**
 * Stable for an event, so it keeps its look until the organiser adds real artwork. The range stops
 * short of purple, which doc 04 rules out.
 */
export function artworkGradient(id: string): string {
  let hue = 0;

  for (const character of id) {
    hue = (hue * 31 + character.charCodeAt(0)) % HUE_RANGE;
  }

  return `linear-gradient(135deg, oklch(0.5 0.1 ${String(hue)}), oklch(0.3 0.08 ${String(hue + 50)}))`;
}
