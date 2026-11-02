'use client';

import { Link } from '@heroui/react';
import NextLink from 'next/link';
import type { ComponentProps, ReactNode, Ref } from 'react';

/**
 * A link inside a sentence, or a row's name in a table. It takes its size and weight from the words
 * around it. A link that stands alone in a panel's header is an `ActionLink`.
 */
export function TextLink({
  href,
  className = 'underline decoration-muted/50 hover:decoration-current',
  children,
}: {
  href: ComponentProps<typeof NextLink>['href'];
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      className={`inline font-[inherit] ${className}`}
      render={({ ref, ...domProps }) => (
        <NextLink {...domProps} ref={ref as Ref<HTMLAnchorElement>} href={href} />
      )}
    >
      {children}
    </Link>
  );
}
