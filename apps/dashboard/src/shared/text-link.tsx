'use client';

import { Link } from '@heroui/react';
import type NextLink from 'next/link';
import type { ComponentProps, ReactNode, Ref } from 'react';

import { AppLink } from './app-link';

export type TextLinkProps = {
  href: ComponentProps<typeof NextLink>['href'];
  className?: string;
  /** For a row in a long list, such as events in a table. See `AppLink`. */
  prefetchOnHover?: boolean;
  children: ReactNode;
};

/**
 * A link inside a sentence, or a row's name in a table. It takes its size and weight from the words
 * around it. A link that stands alone in a panel's header is an `ActionLink`.
 */
export function TextLink({
  href,
  className = 'text-link',
  prefetchOnHover = false,
  children,
}: TextLinkProps) {
  return (
    <Link
      className={`inline font-[inherit] ${className}`}
      // React Aria draws a link with no `href` as a span, and warns when the render gives it an
      // anchor. Its copy only decides that; Next's `Link` below gets the whole address.
      href={typeof href === 'string' ? href : (href.pathname ?? undefined)}
      render={({ ref, ...domProps }) => (
        <AppLink
          {...domProps}
          ref={ref as Ref<HTMLAnchorElement>}
          href={href}
          prefetchOnHover={prefetchOnHover}
        />
      )}
    >
      {children}
    </Link>
  );
}
