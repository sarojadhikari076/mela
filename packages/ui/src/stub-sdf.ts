/**
 * The ticket stub from doc 04, as a signed distance function in GLSL: a rounded ticket with the
 * two notches where the stub tears off, drawn inside a quad whose coordinates run -1 to 1.
 *
 * It is the storefront's one piece of ownable shape language, and it is drawn by two scenes —
 * the hero field's crowd and the confirmation's burst. One source, so the motif cannot quietly
 * become two slightly different tickets.
 */

/**
 * How much of its quad the ticket fills, before the corners are rounded off by `round`.
 *
 * These are not the quad's proportions, and the difference matters: the drawn ticket is `2 ·
 * width / height` times as wide as the quad it sits in, so a quad already shaped like a ticket
 * produces something four times too long. `ticket-fall-flight` works back from these numbers,
 * and its spec holds the result to a ticket's proportions.
 */
export const STUB_EXTENT = { width: 0.78, height: 0.3, round: 0.18 } as const;

const glsl = (value: number) => value.toFixed(3);

export const STUB_SDF = /* glsl */ `
  float stub(vec2 p) {
    vec2 edge = abs(p) - vec2(${glsl(STUB_EXTENT.width)}, ${glsl(STUB_EXTENT.height)});
    float body = length(max(edge, 0.0)) + min(max(edge.x, edge.y), 0.0) - ${glsl(STUB_EXTENT.round)};
    float notch = length(vec2(p.x - 0.36, abs(p.y) - 0.48)) - 0.13;

    return max(body, -notch);
  }
`;

/** The proportions of the quad a stub is drawn on, in whatever units the caller works in. */
export type DrawnAspectArgs = { width: number; height: number };

/** How wide the drawn ticket is against its height, for a quad of the given proportions. */
export function drawnAspect(quad: DrawnAspectArgs): number {
  return (
    (quad.width * (STUB_EXTENT.width + STUB_EXTENT.round)) /
    (quad.height * (STUB_EXTENT.height + STUB_EXTENT.round))
  );
}
