'use client';

import { useEffect } from 'react';

/**
 * Marks the page once React has taken over the shell, as `data-hydrated` on `<html>`. Browser tests
 * wait for it before typing or clicking, because a form used before then drops what was typed. It
 * renders nothing, and costs one attribute.
 *
 * **It cannot promise the whole page is interactive,** and it does not try to. It sits in the root
 * layout, so its effect runs when React commits the chrome — while a route's own client components
 * may still be fetching the chunks that would let them claim the DOM the server sent. A test that
 * presses something one of those renders needs its own wait; `followLink` in the browser tests'
 * `support.ts` explains the window and closes it for links.
 */
export function HydrationMarker() {
  useEffect(() => {
    document.documentElement.dataset.hydrated = 'true';
  }, []);

  return null;
}
