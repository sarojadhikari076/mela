'use client';

import { Link } from '@heroui/react';
import NextLink from 'next/link';
import type { ComponentProps, ReactNode, Ref } from 'react';

import { HoverPrefetchLink } from './hover-prefetch-link';

export type TextLinkProps = {
  href: ComponentProps<typeof NextLink>['href'];
  className?: string;
  /** For a row in a long list, such as events in a table. See `HoverPrefetchLink`. */
  prefetchOnHover?: boolean;
  children: ReactNode;
};

/**
 * A link inside a sentence, or a row's name in a table. It takes its size and weight from the words
 * around it. A link that stands alone in a panel's header is an `ActionLink`.
 */
export function TextLink({
  href,
  className = 'underline decoration-muted/50 hover:decoration-current',
  prefetchOnHover = false,
  children,
}: TextLinkProps) {
  const Anchor = prefetchOnHover ? HoverPrefetchLink : NextLink;

  return (
    <Link
      className={`inline font-[inherit] ${className}`}
      render={({ ref, ...domProps }) => (
        <Anchor {...domProps} ref={ref as Ref<HTMLAnchorElement>} href={href} />
      )}
    >
      {children}
    </Link>
  );
}
