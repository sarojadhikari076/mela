'use client';

import { useEffect } from 'react';

/**
 * Marks the page once React has taken it over, as `data-hydrated` on `<html>`. Browser tests wait
 * for it before typing or clicking, because a form used before then drops what was typed. It
 * renders nothing, and costs one attribute.
 */
export function HydrationMarker() {
  useEffect(() => {
    document.documentElement.dataset.hydrated = 'true';
  }, []);

  return null;
}
