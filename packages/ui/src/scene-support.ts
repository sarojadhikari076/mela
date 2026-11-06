/**
 * Whether this device should be asked to draw a 3D scene at all.
 *
 * Deliberately free of three.js, and it has to stay that way. Both scene components import this
 * eagerly — they are in their pages' first payload, because they decide whether to fetch a scene
 * at all — so anything this file imports is in that payload too. It briefly lived beside the
 * colour helpers in `scene-palette`, which import `Color`, and that alone put 49 KB of three.js
 * into the storefront home page's initial scripts.
 */

/** Either scene is a few hundred soft gradients, which a weak device should not be asked for. */
const LEAST_MEMORY_GIB = 4;

/**
 * Everything this refuses leaves the page exactly as it would be without a scene, which is why
 * there is no loading state and nothing to measure: every page that asks for one is complete
 * before it draws and stays complete if it never does.
 */
export function shouldDraw(): boolean {
  // Someone on data saver asked for less of everything, and this is 130 KB of everything.
  if (navigator.connection?.saveData === true) {
    return false;
  }

  const { deviceMemory } = navigator;

  return deviceMemory === undefined || deviceMemory >= LEAST_MEMORY_GIB;
}
