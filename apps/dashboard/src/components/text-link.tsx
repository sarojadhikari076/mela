'use client';

import { Link } from '@heroui/react';
import NextLink from 'next/link';
import type { ComponentProps, ReactNode, Ref } from 'react';

/** HeroUI's link, navigating through Next.js. */
export function TextLink({
  href,
  children,
}: {
  href: ComponentProps<typeof NextLink>['href'];
  children: ReactNode;
}) {
  return (
    <Link
      render={({ ref, ...domProps }) => (
        <NextLink {...domProps} ref={ref as Ref<HTMLAnchorElement>} href={href} />
      )}
    >
      {children}
    </Link>
  );
}
