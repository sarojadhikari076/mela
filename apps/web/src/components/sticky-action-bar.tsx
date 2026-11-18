'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';

import { STICKY_BAR_HEIGHT } from '../lib/sticky-bar';

export type StickyActionBarProps = {
  /** Said about the bar as a whole, such as "Your basket". */
  label: string;
  /** Hidden where its page's container is expanded, whose own layout has the action in view. */
  isCompactOnly?: boolean;
  children: ReactNode;
};

/**
 * A bar pinned to the bottom of the window with the page's one action in it (doc 04).
 *
 * It's fixed, so it sits over the page rather than in it, and the document has no idea it's there:
 * without help it covers the end of the page, which is where the footer is. So it measures itself
 * into a custom property on the document, and the footer leaves exactly that much room below
 * itself. A measurement rather than a constant, because the bar grows when it carries an error,
 * and it falls to zero when the bar isn't shown at all.
 */
export function StickyActionBar({ label, isCompactOnly = false, children }: StickyActionBarProps) {
  const bar = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const node = bar.current;

    if (!node) {
      return;
    }

    const { style } = document.documentElement;
    const observer = new ResizeObserver(() => {
      // The whole box, border and safe area included, and zero while the bar is hidden at this
      // width, which is exactly the room the footer needs either way.
      style.setProperty(STICKY_BAR_HEIGHT, `${String(node.offsetHeight)}px`);
    });

    observer.observe(node);

    return () => {
      observer.disconnect();
      style.removeProperty(STICKY_BAR_HEIGHT);
    };
  }, []);

  return (
    <div
      ref={bar}
      aria-label={label}
      className={`fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm print:hidden ${
        isCompactOnly ? '@expanded:hidden' : ''
      }`}
      role="region"
    >
      <div className="mx-auto flex w-full max-w-site flex-col gap-2 px-4 py-3 sm:px-8">
        {children}
      </div>
    </div>
  );
}
