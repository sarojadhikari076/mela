import type { ComponentProps } from 'react';

/** `narrow` for a form or a ticket, `reading` for a report and its replies. */
const WIDTHS = { narrow: 'max-w-lg', reading: 'max-w-2xl' } as const;

export type PageShellProps = ComponentProps<'main'> & { width?: keyof typeof WIDTHS };

/**
 * The column of a storefront page that is a task rather than a listing (decision 1064): signing
 * in, finding tickets, a complaint, an order, a family's pages. One gutter and one rhythm, 16px
 * at the sides and 24px down on a phone, 40px down from `sm`, where seventeen pages had each
 * written the same classes out.
 */
export function PageShell({ width = 'narrow', className = '', ...props }: PageShellProps) {
  return (
    <main
      className={`mx-auto w-full flex-1 px-4 py-6 sm:py-10 ${WIDTHS[width]} ${className}`}
      {...props}
    />
  );
}
