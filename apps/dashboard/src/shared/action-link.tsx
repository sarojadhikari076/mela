import { ChevronLeft, ChevronRight } from '@gravity-ui/icons';
import type NextLink from 'next/link';
import type { ComponentProps, ReactNode } from 'react';

import { AppLink } from './app-link';

const STYLE =
  'inline-flex items-center gap-1 rounded-sm text-sm whitespace-nowrap text-muted outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-focus';

type LinkProps = {
  href: ComponentProps<typeof NextLink>['href'];
  'aria-label'?: string;
  children: ReactNode;
};

/** A quiet way on from a panel. It sits beside a heading, and mustn't compete with it. */
export function ActionLink({ children, ...link }: LinkProps) {
  return (
    <AppLink {...link} className={STYLE}>
      {children}
      <ChevronRight aria-hidden className="size-3.5" />
    </AppLink>
  );
}

/** A quiet way back, above a page's title. */
export function BackLink({ children, ...link }: LinkProps) {
  return (
    <AppLink {...link} className={`${STYLE} self-start`}>
      <ChevronLeft aria-hidden className="size-3.5" />
      {children}
    </AppLink>
  );
}
