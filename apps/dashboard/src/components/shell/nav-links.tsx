'use client';

import { buttonVariants } from '@heroui/react';
import NextLink from 'next/link';
import { usePathname } from 'next/navigation';

import { isActive, NAV_ITEMS } from '../../lib/navigation';

/** The main navigation, shared by the sidebar and the phone drawer. */
export function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
        const active = isActive(href, pathname);

        return (
          <NextLink
            key={href}
            aria-current={active ? 'page' : undefined}
            className={buttonVariants({
              variant: active ? 'secondary' : 'ghost',
              className: 'w-full justify-start',
            })}
            href={href}
            onClick={onNavigate}
          >
            <Icon aria-hidden="true" />
            {label}
          </NextLink>
        );
      })}
    </nav>
  );
}
