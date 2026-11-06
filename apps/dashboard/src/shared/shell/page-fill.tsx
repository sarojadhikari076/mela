import type { ComponentProps } from 'react';

/**
 * A page whose main thing should take the height the window has left, rather than sit in a short
 * box with background under it: a table that scrolls inside itself, a board of columns, or a
 * section with nothing in it yet.
 *
 * `data-page-fill` is what the event layout looks for, with `has-data-page-fill:h-full`, to decide
 * whether its own column is as tall as the window or as tall as its content.
 */
export function PageFill({ className = '', ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-page-fill
      className={`flex h-full min-h-0 flex-col gap-4 ${className}`.trim()}
      {...props}
    />
  );
}
