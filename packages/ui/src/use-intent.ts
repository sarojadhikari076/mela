'use client';

import {
  useState,
  type FocusEventHandler,
  type MouseEventHandler,
  type TouchEventHandler,
} from 'react';

/** The handlers that show someone is about to follow a link. */
export type IntentHandlers<T extends Element> = {
  onFocus?: FocusEventHandler<T>;
  onMouseEnter?: MouseEventHandler<T>;
  onTouchStart?: TouchEventHandler<T>;
};

/**
 * A link's `prefetch`, and the handlers that change it, each still calling the one it was given.
 * With `onIntent`, the link prefetches only once someone points at it, focuses it or touches it,
 * where prefetching as it is drawn costs more than it saves: a long list's rows (decision 286),
 * and the header's and footer's links, which every page draws (doc 11's LCP). Otherwise `null`,
 * Next's "decide for yourself". Each app's link passes this to its own `Link`, so this package
 * stays free of a framework.
 */
export function usePrefetchIntent<T extends Element>(
  onIntent: boolean,
  { onFocus, onMouseEnter, onTouchStart }: IntentHandlers<T>,
): Required<IntentHandlers<T>> & { prefetch: false | null } {
  const [isWanted, setIsWanted] = useState(false);

  return {
    prefetch: !onIntent || isWanted ? null : false,
    onFocus: (event) => {
      setIsWanted(true);
      onFocus?.(event);
    },
    onMouseEnter: (event) => {
      setIsWanted(true);
      onMouseEnter?.(event);
    },
    onTouchStart: (event) => {
      setIsWanted(true);
      onTouchStart?.(event);
    },
  };
}
