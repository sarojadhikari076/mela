'use client';

import { Bars } from '@gravity-ui/icons';
import {
  SheetBackdrop,
  SheetBody,
  SheetCloseTrigger,
  SheetContent,
  SheetDialog,
  SheetHandle,
  SheetHeader,
  SheetHeading,
  SheetRoot,
} from '@heroui/react';
import { Logo, useIsCompactWindow, IconButton } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useCallback, type ReactNode } from 'react';

import { ExpandedSidebarScope, useMenuSheet } from './sidebar-state';

export type MobileNavProps = { children: ReactNode };

/**
 * The same navigation as the desktop sidebar, always with its labels. Up from the bottom on a
 * phone, in from the right on a tablet, like every other sheet.
 *
 * Its own `Sheet` rather than `SheetPanel`, because this one is never unmounted: the hamburger
 * lives inside it and the panel has to be able to open again. `SheetPanel` is for the overlays
 * whose call site renders them only while they are open, which is every other one.
 */
export function MobileNav({ children }: MobileNavProps) {
  const t = useTranslations('nav');
  const isCompact = useIsCompactWindow();
  const { isOpen, setIsOpen } = useMenuSheet();
  const close = useCallback(() => {
    setIsOpen(false);
  }, [setIsOpen]);

  return (
    <SheetRoot isOpen={isOpen} placement={isCompact ? 'bottom' : 'right'} onOpenChange={setIsOpen}>
      <IconButton
        icon={Bars}
        label={t('openMenu')}
        size="sm"
        variant="ghost"
        onPress={() => {
          setIsOpen(true);
        }}
      />
      <SheetBackdrop>
        {/*
          Narrower than a panel of work. Doc 04's reason holds whichever edge it comes from: you
          are navigating *from* somewhere, so that somewhere stays on screen -- beside it on a
          tablet, above it on a phone.
        */}
        <SheetContent className={isCompact ? '' : 'w-[20rem] max-w-[85vw]'}>
          <SheetDialog aria-label={t('menu')}>
            {isCompact && <SheetHandle />}
            <SheetCloseTrigger aria-label={t('close')} />
            <SheetHeader>
              <SheetHeading>
                <Logo />
              </SheetHeading>
            </SheetHeader>
            <SheetBody className="flex flex-col gap-4">
              <ExpandedSidebarScope onNavigate={close}>{children}</ExpandedSidebarScope>
            </SheetBody>
          </SheetDialog>
        </SheetContent>
      </SheetBackdrop>
    </SheetRoot>
  );
}
