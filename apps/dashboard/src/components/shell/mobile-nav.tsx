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
import type { Membership } from '@ticketpulse/contracts';
import { Logo } from '@ticketpulse/ui';
import { useState } from 'react';

import { NavLinks } from './nav-links';
import { OrganizationSwitcher } from './organization-switcher';

export function MobileNav({
  organizations,
  activeId,
}: {
  organizations: Membership[];
  activeId: string;
}) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <DrawerRoot>
      <Button
        isIconOnly
        aria-label="Open menu"
        variant="ghost"
        onPress={() => {
          setIsOpen(true);
        }}
      >
        <Bars />
      </Button>
      <DrawerBackdrop isOpen={isOpen} onOpenChange={setIsOpen}>
        <DrawerContent placement="left">
          <DrawerDialog aria-label="Menu">
            <DrawerCloseTrigger />
            <DrawerHeader>
              <DrawerHeading>
                <Logo />
              </DrawerHeading>
            </DrawerHeader>
            <DrawerBody className="flex flex-col gap-4">
              <OrganizationSwitcher organizations={organizations} activeId={activeId} />
              <NavLinks
                onNavigate={() => {
                  setIsOpen(false);
                }}
              />
            </DrawerBody>
          </DrawerDialog>
        </DrawerContent>
      </DrawerBackdrop>
    </DrawerRoot>
  );
}
