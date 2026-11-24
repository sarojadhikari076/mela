import { brandColorId, type BrandColorId } from '@mela/contracts';
import { useEffect, useSyncExternalStore } from 'react';
import { Uniwind } from 'uniwind';

import { accentVariables, BRAND_THEMES, tabColoursOf, type Theme } from './brand-colours';

/*
 * An organiser's brand colour on the phone (decision 1080), as the web accents an organiser's pages
 * and dashboard with it (`organizationSchema.brandColor`). It replaces the accent, and the tints
 * HeroUI Native mixes from it, in both themes: what you press, a chosen thing, a link, a focused
 * field, the tab in use. Danger, success and warning keep their own colours, so a red brand and a
 * refusal never read alike, and every brand colour was chosen for white text at 4.5:1 and for 3:1
 * against both pages (`branding.ts`), so nothing here can make a button unreadable.
 *
 * The tints are worked out here, in OKLab as HeroUI's `color-mix(in oklab, …)` does, and written
 * as plain RGB: Reanimated animates colours and can't read `color-mix` or OKLCH.
 */

let applied: BrandColorId | null = null;
const listeners = new Set<() => void>();

/**
 * Accents the app with a brand colour, or with Mela's own red for null or anything unknown. Every
 * screen in use repaints at once, as Uniwind tells each style that reads a variable.
 */
export function applyBrandColour(id: string | null | undefined): void {
  const chosen = brandColorId(id);

  if (chosen === applied) {
    return;
  }

  applied = chosen;

  for (const theme of BRAND_THEMES) {
    Uniwind.updateCSSVariables(theme, accentVariables(chosen, theme));
  }

  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

/** The brand colour in use, for what isn't drawn from Uniwind's variables, such as native tabs. */
export function useBrandInUse(): BrandColorId {
  return useSyncExternalStore(
    subscribe,
    () => applied ?? brandColorId(null),
    () => brandColorId(null),
  );
}

/** The tab bar's tint and Android's pill under the tab in use, in the brand colour in use. */
export function useBrandTabColours(theme: Theme): { tint: string; indicator: string } {
  return tabColoursOf(useBrandInUse(), theme);
}

/** The whole app in a colour while it's the one in use: Mela Business's organisation's. */
export function useBrandColour(id: string | null | undefined): void {
  useEffect(() => {
    applyBrandColour(id);
  }, [id]);
}
