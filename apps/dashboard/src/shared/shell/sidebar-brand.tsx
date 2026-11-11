'use client';

import { Logo } from '@mela/ui';
import NextLink from 'next/link';
import { useTranslations } from 'next-intl';

import { useSidebar } from './sidebar-state';

export function SidebarBrand() {
  const t = useTranslations('nav');
  const { isCollapsed } = useSidebar();

  return (
    <NextLink
      aria-label={t('melaHome')}
      className={`flex h-14 shrink-0 items-center overflow-hidden border-b border-separator ${isCollapsed ? 'justify-center' : 'px-4'}`}
      href="/"
    >
      <Logo markOnly={isCollapsed} />
    </NextLink>
  );
}
