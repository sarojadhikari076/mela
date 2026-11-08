'use client';

import { DrawerBackdrop, DrawerContent, DrawerDialog, DrawerRoot } from '@heroui/react';
import type { ReactNode } from 'react';

/**
 * On the dialog, because DrawerContent is the full-screen wrapper that pins it to the right.
 *
 * Below `sm` every drawer is the whole screen. HeroUI's own panel is `w-80 max-w-[85vw]`, which on
 * a 375px phone leaves 271px of content inside the padding: a two-column stat block, a price beside
 * its fee, or an email in a list all break up in it, and the 57px of page left showing behind is
 * too narrow to read or to aim at. A full-bleed sheet gives 343px, a quarter more, and the page
 * gutter beside it (`p-4`, the same as `main`) instead of HeroUI's `p-6`. The `max-sm:` prefix is
 * deliberate: it can't collide with the `sm:` widths below, whatever order Tailwind emits them in.
 */
const FULL_BLEED = 'max-sm:w-full max-sm:max-w-full max-sm:p-4';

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
          <DrawerDialog
            aria-label={label}
            className={`${FULL_BLEED} ${WIDTHS[width]} ${className}`}
          >
            {children}
          </DrawerDialog>
        </DrawerContent>
      </DrawerBackdrop>
    </DrawerRoot>
  );
}
