'use client';

import { ChevronDown } from '@gravity-ui/icons';
import { useEffect, useRef, type ReactNode } from 'react';

export type FilterMenuProps = {
  /** What the filter is, such as "When". The pill says this until something is chosen. */
  label: string;
  /** The choice in force, which the pill says in place of its label. */
  chosen: string | null;
  /** The choices, as links. */
  children: ReactNode;
};

/**
 * One filter as a pill that opens its choices (decision 606).
 *
 * It is a `<details>`, so it opens and its links work before any script has loaded, and `name`
 * makes the four of them open one at a time. What a script adds is the manners: it closes on a
 * choice, on a press outside and on Escape, where the element alone stays open until its pill is
 * pressed again.
 */
export function FilterMenu({ label, chosen, children }: FilterMenuProps) {
  const details = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const close = () => {
      details.current?.removeAttribute('open');
    };
    const onPress = ({ target }: PointerEvent) => {
      if (target instanceof Node && !details.current?.contains(target)) {
        close();
      }
    };
    const onKey = ({ key }: KeyboardEvent) => {
      if (key === 'Escape' && details.current?.open) {
        close();
        details.current.querySelector('summary')?.focus();
      }
    };

    document.addEventListener('pointerdown', onPress);
    document.addEventListener('keydown', onKey);

    return () => {
      document.removeEventListener('pointerdown', onPress);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <details
      ref={details}
      className="group sm:relative"
      name="event-filters"
      // A choice is a link to the same page, which keeps this element: without this it would
      // still be open over the new results.
      onClick={({ target }) => {
        if (target instanceof Element && target.closest('a')) {
          details.current?.removeAttribute('open');
        }
      }}
    >
      <summary
        className={`flex min-h-10 cursor-pointer list-none items-center gap-1.5 rounded-full border px-4 text-sm font-medium whitespace-nowrap outline-none transition-colors duration-(--duration-fast) select-none focus-visible:ring-2 focus-visible:ring-focus [&::-webkit-details-marker]:hidden ${
          chosen === null
            ? 'border-border bg-surface hover:bg-surface-secondary'
            : 'border-accent bg-accent-soft text-accent-soft-foreground'
        }`}
      >
        <span className="sr-only">{label}: </span>
        {chosen ?? label}
        <ChevronDown
          aria-hidden
          className="size-3.5 transition-transform duration-(--duration-fast) group-open:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      {/* Across the row on a phone, where a panel hung from the last pill would leave the screen;
          under its own pill from `sm`. */}
      <div className="absolute inset-x-0 z-20 mt-2 max-h-80 overflow-y-auto rounded-xl border border-border bg-overlay p-1.5 shadow-lg sm:inset-x-auto sm:left-0 sm:min-w-56">
        {children}
      </div>
    </details>
  );
}
