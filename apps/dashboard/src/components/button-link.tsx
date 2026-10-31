import { buttonVariants } from '@heroui/react';
import NextLink from 'next/link';
import type { ComponentProps, ReactNode } from 'react';

/** A link that looks like HeroUI's primary button. */
export function ButtonLink({
  href,
  children,
}: {
  href: ComponentProps<typeof NextLink>['href'];
  children: ReactNode;
}) {
  return (
    <NextLink className={buttonVariants({ variant: 'primary' })} href={href}>
      {children}
    </NextLink>
  );
}
