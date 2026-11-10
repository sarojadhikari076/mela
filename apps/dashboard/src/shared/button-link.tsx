import { buttonVariants } from '@heroui/react';
import type NextLink from 'next/link';
import type { ComponentProps, ReactNode } from 'react';

import { AppLink } from './app-link';

export type ButtonLinkProps = {
  href: ComponentProps<typeof NextLink>['href'];
  variant?: 'primary' | 'secondary';
  children: ReactNode;
};

/** A link that looks like one of HeroUI's buttons. */
export function ButtonLink({ href, variant = 'primary', children }: ButtonLinkProps) {
  return (
    <AppLink className={buttonVariants({ variant })} href={href}>
      {children}
    </AppLink>
  );
}
