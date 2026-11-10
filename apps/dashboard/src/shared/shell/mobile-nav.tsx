'use client';

import { Bars } from '@gravity-ui/icons';
import {
  Button,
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
import { Logo, useIsCompactWindow } from '@mela/ui';
import { useCallback, useState, type ReactNode } from 'react';

import { ExpandedSidebarScope } from './sidebar-state';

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
  const isCompact = useIsCompactWindow();
  const [isOpen, setIsOpen] = useState(false);
  const close = useCallback(() => {
    setIsOpen(false);
  }, []);

  return (
    <SheetRoot isOpen={isOpen} placement={isCompact ? 'bottom' : 'right'} onOpenChange={setIsOpen}>
      <Button
        isIconOnly
        aria-label="Open menu"
        size="sm"
        variant="ghost"
        onPress={() => {
          setIsOpen(true);
        }}
      >
        <Bars aria-hidden />
      </Button>
      <SheetBackdrop>
        {/*
          Narrower than a panel of work. Doc 04's reason holds whichever edge it comes from: you
          are navigating *from* somewhere, so that somewhere stays on screen -- beside it on a
          tablet, above it on a phone.
        */}
        <SheetContent className={isCompact ? '' : 'w-[20rem] max-w-[85vw]'}>
          <SheetDialog aria-label="Menu">
            {isCompact && <SheetHandle />}
            <SheetCloseTrigger aria-label="Close" />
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
