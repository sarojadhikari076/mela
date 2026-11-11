'use client';

import { useEffect, useRef } from 'react';

/**
 * Moves focus to an element, usually a heading with `tabIndex={-1}`, each time `view` changes
 * after the first render. When one view replaces another in place, the button that was pressed
 * has gone, and without this the next Tab starts from the top of the page. Keyboard and screen
 * reader users start the new view at its top instead.
 */
export function useFocusOnChange<Target extends HTMLElement = HTMLHeadingElement>(view: unknown) {
  const target = useRef<Target>(null);
  const shown = useRef(view);

  useEffect(() => {
    if (!Object.is(shown.current, view)) {
      shown.current = view;
      target.current?.focus();
    }
  }, [view]);

  return target;
}
