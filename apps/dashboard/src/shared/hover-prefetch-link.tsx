'use client';

import NextLink from 'next/link';
import { useState, type ComponentProps } from 'react';

/**
 * A link for long lists, such as event cards, that prefetches when someone points at it, focuses it
 * or touches it, rather than whenever it scrolls into view. Prefetching an event renders its header,
 * which costs API calls, and a refresh prefetches every visible link again. Next.js's own pattern
 * for large lists (doc 14, decision 286).
 */
export function HoverPrefetchLink({
  onFocus,
  onMouseEnter,
  onTouchStart,
  ...props
}: Omit<ComponentProps<typeof NextLink>, 'prefetch'>) {
  const [isWanted, setIsWanted] = useState(false);

  return (
    <NextLink
      {...props}
      prefetch={isWanted ? null : false}
      onFocus={(event) => {
        setIsWanted(true);
        onFocus?.(event);
      }}
      onMouseEnter={(event) => {
        setIsWanted(true);
        onMouseEnter?.(event);
      }}
      onTouchStart={(event) => {
        setIsWanted(true);
        onTouchStart?.(event);
      }}
    />
  );
}
