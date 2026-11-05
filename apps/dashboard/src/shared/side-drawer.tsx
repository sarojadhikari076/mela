'use client';

import { DrawerBackdrop, DrawerContent, DrawerDialog, DrawerRoot } from '@heroui/react';
import type { ReactNode } from 'react';

// On the dialog, because DrawerContent is the full-screen wrapper that pins it to the right.
const WIDTHS = {
  sm: 'sm:w-[28rem] sm:max-w-[28rem]',
  md: 'sm:w-[32rem] sm:max-w-[32rem]',
  lg: 'sm:w-[36rem] sm:max-w-[36rem]',
};

export type SideDrawerProps = {
  label: string;
  width: keyof typeof WIDTHS;
  className?: string;
  onClose: () => void;
  children: ReactNode;
};

/** A panel that opens on top of the page from the right, for as long as it's rendered. */
export function SideDrawer({ label, width, className = '', onClose, children }: SideDrawerProps) {
  return (
    <DrawerRoot>
      <DrawerBackdrop
        isOpen
        onOpenChange={(isOpen) => {
          if (!isOpen) {
            onClose();
          }
        }}
      >
        <DrawerContent placement="right">
          <DrawerDialog aria-label={label} className={`${WIDTHS[width]} ${className}`}>
            {children}
          </DrawerDialog>
        </DrawerContent>
      </DrawerBackdrop>
    </DrawerRoot>
  );
}
