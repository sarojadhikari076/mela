'use client';

import { buttonVariants } from '@heroui/react';
import type { ComponentProps, ReactNode } from 'react';

import { AppLink } from '../../app-link';

type Href = ComponentProps<typeof AppLink>['href'];

export type TextLinkProps = { href: Href; className?: string; children: ReactNode };

/** A link inside a sentence, or a row's name, in the page's language (`/ne` stays on it). */
export function TextLink({ href, className = '', children }: TextLinkProps) {
  return (
    <AppLink className={`text-link ${className}`} href={href}>
      {children}
    </AppLink>
  );
}

export type ButtonLinkProps = {
  href: Href;
  variant?: 'primary' | 'secondary' | 'tertiary';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  children: ReactNode;
};

/** A link that looks like one of HeroUI's buttons. */
export function ButtonLink({
  href,
  variant = 'primary',
  size = 'md',
  className = '',
  children,
}: ButtonLinkProps) {
  return (
    <AppLink className={`${buttonVariants({ variant, size })} ${className}`} href={href}>
      {children}
    </AppLink>
  );
}
