import { applyBrandColour } from '@mela/native/brand';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

/**
 * A screen in its organiser's colour while it's on top (decision 1080), as the storefront's event
 * and organiser pages and its checkout are; Mela's own red again as it's left, so the tabs and the
 * next organiser's page never wear this one's.
 */
export function useBrandColourWhileFocused(id: string | null | undefined): void {
  useFocusEffect(
    useCallback(() => {
      applyBrandColour(id);

      return () => {
        applyBrandColour(null);
      };
    }, [id]),
  );
}
