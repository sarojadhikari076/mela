'use client';

import { Bars } from '@gravity-ui/icons';
import {
  Button,
  DrawerBackdrop,
  DrawerBody,
  DrawerCloseTrigger,
  DrawerContent,
  DrawerDialog,
  DrawerHeader,
  DrawerHeading,
  DrawerRoot,
} from '@heroui/react';
import { Logo } from '@ticketpulse/ui';
import { useCallback, useState, type ReactNode } from 'react';

import { ExpandedSidebarScope } from './sidebar-state';

export type MobileNavProps = { children: ReactNode };

/** The same navigation as the desktop sidebar, always with its labels. */
export function MobileNav({ children }: MobileNavProps) {
  const [isOpen, setIsOpen] = useState(false);
  const close = useCallback(() => {
    setIsOpen(false);
  }, []);

  return (
    <DrawerRoot>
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
      <DrawerBackdrop isOpen={isOpen} onOpenChange={setIsOpen}>
        <DrawerContent placement="right">
          <DrawerDialog aria-label="Menu">
            <DrawerCloseTrigger />
            <DrawerHeader>
              <DrawerHeading>
                <Logo />
              </DrawerHeading>
            </DrawerHeader>
            <DrawerBody className="flex flex-col gap-4">
              <ExpandedSidebarScope onNavigate={close}>{children}</ExpandedSidebarScope>
            </DrawerBody>
          </DrawerDialog>
        </DrawerContent>
      </DrawerBackdrop>
    </DrawerRoot>
  );
}
