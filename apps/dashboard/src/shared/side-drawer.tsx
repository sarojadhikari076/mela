'use client';

import {
  DrawerBackdrop,
  DrawerCloseTrigger,
  DrawerContent,
  DrawerDialog,
  DrawerRoot,
} from '@heroui/react';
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
            {/*
              **Every drawer gets its cross from here, and exactly one.** Twelve drawers each
              rendered their own and the filters sheet did not, which is the whole of the bug: on
              a phone `FULL_BLEED` above makes a drawer the entire screen, so there is no page
              behind it to press, and a phone has no Escape key -- the sheet had nothing on it
              that would shut it. Twelve copies is also why one could be missed, so the copies are
              gone and this is the only one. HeroUI positions it `absolute end-4 top-4` over the
              dialog and wires it to the dialog's own close, so it works whatever a drawer puts in
              its header, and `drawer__header` keeps that corner clear in `globals.css`.

              `mobile-nav` builds its drawer from HeroUI directly rather than through this, and
              keeps its own.
            */}
            <DrawerCloseTrigger
              /*
               * Just "Close". Naming it `Close ${label}` put the drawer's own name inside its
               * close button, so "Close Add option" and the Add option button that submits the
               * form became two controls with the same words in them -- ambiguous to anything
               * matching by name, which the e2e suite found at once and a screen reader user
               * would meet as two things called the same thing. The dialog already carries the
               * name; the button inside it only has to say what it does.
               */
              aria-label="Close"
              // HeroUI's is 24px. Below `sm` this is the only way out of a sheet that covers the
              // screen, on the kind of screen that is pressed with a thumb, so there it is a
              // 44px target -- doc 04's size for a control. From `sm` the drawer is a panel
              // beside a page that can also be pressed, and it goes back to being small.
              // `theme.css` puts it at the dialog's own `p-6`; `FULL_BLEED` above makes that
              // `p-4` below `sm`, so the cross follows the padding it is aligning to.
              className="size-11 p-3.5 max-sm:end-4 max-sm:top-4 sm:size-8 sm:p-2"
            />
            {children}
          </DrawerDialog>
        </DrawerContent>
      </DrawerBackdrop>
    </DrawerRoot>
  );
}
