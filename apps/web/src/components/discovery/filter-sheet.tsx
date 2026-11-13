'use client';

import { Sliders, Xmark } from '@gravity-ui/icons';
import { buttonVariants } from '@heroui/react';
import { useEffect, useRef, type ReactNode } from 'react';

export type FilterSheetProps = {
  /** "Filters", on the button and over the sheet. */
  label: string;
  /** How many filters are in force, shown on the button. */
  count: number;
  closeLabel: string;
  /** The filters, each a heading over its choices as links. */
  children: ReactNode;
  /** The sheet's last row: clear them all, or see the results. */
  footer: ReactNode;
};

/**
 * Every filter in one sheet from the bottom of a phone's screen (decision 610). Four dropdowns in a
 * row wrapped to two lines there, and each opened a panel the width of the screen anyway.
 *
 * A `<details>`, like the pills a wider screen has, so it opens and its links work before any
 * script has loaded: a choice is a link to the filtered page, which arrives with the sheet shut. A
 * script adds the manners: it closes on a choice, on the backdrop, on its close button and on Escape.
 */
export function FilterSheet({ label, count, closeLabel, children, footer }: FilterSheetProps) {
  const details = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const onKey = ({ key }: KeyboardEvent) => {
      if (key === 'Escape' && details.current?.open) {
        details.current.removeAttribute('open');
        details.current.querySelector('summary')?.focus();
      }
    };

    document.addEventListener('keydown', onKey);

    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <details
      ref={details}
      className="group md:hidden"
      onClick={({ target }) => {
        if (target instanceof Element && target.closest('a, [data-close]')) {
          details.current?.removeAttribute('open');
        }
      }}
    >
      <summary
        aria-label={count > 0 ? `${label} (${String(count)})` : label}
        className={buttonVariants({
          isIconOnly: true,
          variant: 'secondary',
          className: `relative min-h-12 min-w-12 cursor-pointer list-none select-none [&::-webkit-details-marker]:hidden ${
            count > 0 ? 'bg-accent-soft text-accent-soft-foreground' : ''
          }`,
        })}
      >
        <Sliders aria-hidden />
        {count > 0 && (
          <span
            aria-hidden
            className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-sm bg-accent text-xs font-semibold text-accent-foreground tabular-nums"
          >
            {count}
          </span>
        )}
      </summary>
      <div data-close className="fixed inset-0 z-40 bg-black/60" />
      <div
        aria-label={label}
        className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col rounded-t-lg border-t border-border bg-overlay shadow-lg"
        role="group"
      >
        <div className="flex items-center justify-between gap-4 border-b border-separator py-2 pr-2 pl-4">
          <span className="font-semibold">{label}</span>
          <button
            data-close
            aria-label={closeLabel}
            className={buttonVariants({ isIconOnly: true, variant: 'ghost' })}
            type="button"
          >
            <Xmark aria-hidden className="pointer-events-none" />
          </button>
        </div>
        <div className="flex flex-col gap-5 overflow-y-auto overscroll-contain p-4">{children}</div>
        <div className="flex items-center justify-between gap-3 border-t border-separator p-4">
          {footer}
        </div>
      </div>
    </details>
  );
}
