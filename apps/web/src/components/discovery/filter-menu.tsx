'use client';

import { ChevronDown } from '@gravity-ui/icons';
import { buttonVariants } from '@heroui/react';
import { useEffect, useRef, type ReactNode } from 'react';

export type FilterMenuProps = {
  /** What the filter is, such as "When". The pill says this until something is chosen. */
  label: string;
  /** The choice in force, which the pill says in place of its label. */
  chosen: string | null;
  /** Which edge of the pill its choices hang from: `end` for a pill near the row's right edge. */
  align?: 'start' | 'end';
  /** The choices, as links. */
  children: ReactNode;
};

/**
 * One filter as a button that opens its choices, from a tablet up (decisions 606 and 610). A phone
 * has them all in `FilterSheet`.
 *
 * It is a `<details>`, so it opens and its links work before any script has loaded, and `name`
 * makes the four of them open one at a time. What a script adds is the manners: it closes on a
 * choice, on a press outside and on Escape, where the element alone stays open until its pill is
 * pressed again.
 */
export function FilterMenu({ label, chosen, align = 'start', children }: FilterMenuProps) {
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
      className="group relative"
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
        // The app's own secondary button, so the row has the shape of every other control.
        className={buttonVariants({
          variant: 'secondary',
          className: `min-h-12 cursor-pointer list-none gap-1.5 whitespace-nowrap select-none [&::-webkit-details-marker]:hidden ${
            chosen === null ? '' : 'bg-accent-soft text-accent-soft-foreground'
          }`,
        })}
      >
        <span className="sr-only">{label}: </span>
        {chosen ?? label}
        <ChevronDown
          aria-hidden
          className="size-3.5 transition-transform duration-(--duration-fast) group-open:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      <div
        className={`absolute z-20 mt-2 max-h-80 min-w-56 overflow-y-auto rounded-lg border border-border bg-overlay p-1.5 shadow-lg ${
          align === 'end' ? 'right-0' : 'left-0'
        }`}
      >
        {children}
      </div>
    </details>
  );
}
