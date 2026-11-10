'use client';

import {
  AlertDialogIcon,
  Button,
  SheetBackdrop,
  SheetBody,
  SheetClose,
  SheetCloseTrigger,
  SheetContent,
  SheetDialog,
  SheetFooter,
  SheetHandle,
  SheetHeader,
  SheetHeading,
  SheetRoot,
} from '@heroui/react';
import { useCallback, useState, type ReactNode } from 'react';

import { useIsCompactWindow } from './use-compact-window.js';

/**
 * Every overlay in the dashboard and the door app is one of these three sheets. HeroUI v3's Sheet
 * is React Aria's scroll-snap sheet: a panel that lives in a scroll container, so a swipe moves it
 * natively, it can rest part-way open, and sheets stack. Modal, Drawer and AlertDialog are still
 * in HeroUI and were not deprecated by it -- we moved because one component with one responsive
 * rule beats three with none (decision 410).
 *
 * ## The one rule
 *
 * | | Phone (`< 600`) | Tablet and desktop (`>= 600`) |
 * |---|---|---|
 * | `SheetPanel` -- work beside the page | Bottom, full width, drag handle | Right, 28 to 36rem |
 * | `ConfirmSheet` -- a blocking question | Bottom, full width, drag handle | Bottom, a centred card |
 * | `FormSheet` -- a short form | Bottom, full width, drag handle | Bottom, a centred card |
 *
 * A panel is for carrying on with the page behind it, so it takes the edge with the most room: the
 * right on a pointer, the bottom under a thumb. A question is not beside the work, it *is* the
 * work until it is answered, so it stays in front of you at every width and only stops being a
 * wall-to-wall band once there is width to waste (`POINTER_CARD`).
 *
 * **HeroUI gives none of this for free.** `placement` is a single value on the root that reaches
 * every part through React context and ends up as React Aria's scroll `position`; HeroUI's own
 * docs say to do the breakpoint logic yourself, and `sheet.css` says not to try it in CSS -- "Do
 * not set transform or position on the panel; that fights the scrollport". So one media query
 * decides, in JavaScript, and hands down a prop. See `useIsCompactWindow`.
 */

/**
 * A panel's width on a pointer. `max-w` is the narrow-tablet guard: 36rem is wider than a 600px
 * window, and a panel wider than its window has nowhere to come from.
 *
 * Written out in full rather than built from a template, because Tailwind scans source text and a
 * class joined together at runtime is a class it never sees and never emits.
 */
const PANEL_WIDTHS = {
  sm: 'w-[28rem] max-w-[92vw]',
  md: 'w-[32rem] max-w-[92vw]',
  lg: 'w-[36rem] max-w-[92vw]',
};

/**
 * A question or a short form, once the window is not a phone: 28rem -- what `Modal size="md"` and
 * the alert dialog both were, so nothing changed measure in the move -- centred, and floated off
 * the bottom edge by `isDetached`.
 *
 * **The float has to come from `isDetached`, and the width has to come from here.** `isDetached`
 * alone is `m-2` plus full width, which on a 1440 laptop is a 1,424px strip holding one sentence
 * and two buttons. A margin alone can't do it either: a plain bottom sheet is laid out with
 * `overscrollPadding`, which React Aria implements as a viewport of padding under the panel and
 * an inline `margin-bottom: -100dvh` to take it back out of the layout -- an inline style, so a
 * `mb-2` class never lands and the card sits flush against the edge with its rounded bottom
 * corners off-screen. `isDetached` is the prop that turns that padding off.
 *
 * So the two work together: `isDetached` supplies the inset and the full rounding, and these
 * utilities cap the width and centre it. `m-2` is a `margin` shorthand, so `mx-auto` -- a later
 * cascade layer -- replaces only its inline axis and leaves the 8px top and bottom alone.
 */
const POINTER_CARD = 'mx-auto w-[28rem] max-w-[calc(100%-1rem)]';

type SheetLifecycle = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onAnimationEnd: (isOpen: boolean) => void;
};

/**
 * A sheet that is open for as long as it is rendered, with its exit animation intact.
 *
 * Every call site in the repo is `{isOpen && <SheetPanel onClose={...} />}` -- the parent owns a
 * boolean and unmounts the overlay. Reporting the close the moment it is asked for would take the
 * panel off the screen mid-animation, which is what the drawers used to do. So the sheet closes
 * *itself* first, stays mounted while React Aria scrolls it off its edge, and only tells the
 * parent once that has finished. Call sites keep the state they already had and get an exit
 * animation they never had.
 *
 * `onOpenChange`, never the root's own `onClose`: `SheetRoot` fires `onClose` from the same
 * handler that fires `onOpenChange`, the instant a close is *requested*, which is exactly the
 * early unmount this exists to avoid.
 */
function useSheetLifecycle(onClose: () => void): SheetLifecycle {
  const [isOpen, setIsOpen] = useState(true);

  return {
    isOpen,
    onOpenChange: useCallback((open: boolean) => {
      if (!open) {
        setIsOpen(false);
      }
    }, []),
    // React Aria reports the exit once, and HeroUI's lifecycle keeps this in a ref, so a fresh
    // identity each render costs nothing.
    onAnimationEnd: useCallback(
      (open: boolean) => {
        if (!open) {
          onClose();
        }
      },
      [onClose],
    ),
  };
}

type SheetShellProps = {
  label: string;
  /** `alertdialog` for a question. Everything else is a plain dialog. */
  role?: 'dialog' | 'alertdialog';
  /**
   * The edge on a pointer. A phone is always the bottom, because that is where a thumb is; the
   * only choice left is whether a wider window puts the sheet beside the page or in front of it.
   */
  edge: 'right' | 'bottom';
  /** How the sheet is sized and shaped on a pointer. A phone takes HeroUI's full-width default. */
  pointerContent: string;
  /**
   * Float the sheet off the edge on a pointer, rounding all four corners. A phone never detaches:
   * a bottom sheet belongs against the edge it came from.
   */
  isDetachedOnPointer?: boolean;
  /** The caller's own dialog classes, at every width. */
  className?: string;
  hasCloseTrigger?: boolean;
  onClose: () => void;
  children: ReactNode;
};

/**
 * What all three sheets are: a root that knows its edge, a backdrop, a sized panel, and a dialog
 * with a grip on a phone. The three differ only in the edge they take, how wide they are on a
 * pointer, and whether a cross belongs in the corner -- so that is all they pass.
 */
function SheetShell({
  label,
  role,
  edge,
  pointerContent,
  isDetachedOnPointer = false,
  className = '',
  hasCloseTrigger = false,
  onClose,
  children,
}: SheetShellProps) {
  const isCompact = useIsCompactWindow();
  const { isOpen, onOpenChange, onAnimationEnd } = useSheetLifecycle(onClose);

  return (
    <SheetRoot
      isDetached={!isCompact && isDetachedOnPointer}
      isOpen={isOpen}
      placement={isCompact ? 'bottom' : edge}
      onAnimationEnd={onAnimationEnd}
      onOpenChange={onOpenChange}
    >
      <SheetBackdrop>
        {/* On a phone HeroUI's default is already right: full width, 2rem of page left showing. */}
        <SheetContent className={isCompact ? '' : pointerContent}>
          <SheetDialog aria-label={label} className={className} role={role}>
            {/*
              The grip that says the sheet can be dragged. Touch dismissal is native scroll
              snapping and works without it; the handle is what tells a thumb so, and what gives a
              mouse something to drag. A sheet against the right edge of a desktop is not dragged,
              so it doesn't pretend to be.
            */}
            {isCompact && <SheetHandle />}
            {/*
              **A sheet gets its cross from here, and exactly one.** Twelve drawers each rendered
              their own and the filters sheet did not, which was the whole of that bug: a
              full-width sheet leaves no page behind it to press, and a phone has no Escape key, so
              the filters had nothing on them that would shut them. Twelve copies is also why one
              could be missed, so the copies are gone and this is the only one.

              Just "Close". Naming it `Close ${label}` put the sheet's own name inside its close
              button, so "Close Add option" and the Add option button that submits the form became
              two controls with the same words in them -- ambiguous to anything matching by name,
              which the e2e suite found at once and a screen reader user would meet as two things
              called the same thing. The dialog already carries the name; the button inside it only
              has to say what it does.

              `theme.css` puts it on the header's own gutter, drops it below the handle when there
              is one, keeps that corner of the header clear, and widens it to doc 04's 44px on a
              coarse pointer without moving anything.
            */}
            {hasCloseTrigger && <SheetCloseTrigger aria-label="Close" />}
            {children}
          </SheetDialog>
        </SheetContent>
      </SheetBackdrop>
    </SheetRoot>
  );
}

export type SheetPanelProps = {
  /** The panel's accessible name, such as `Order MELA-1234`. */
  label: string;
  width: keyof typeof PANEL_WIDTHS;
  className?: string;
  onClose: () => void;
  /** `SheetHeader`, `SheetBody` and `SheetFooter` from `@heroui/react`. */
  children: ReactNode;
};

/**
 * A panel of work over the page: an order, a ticket type, a guest, the filters, the navigation.
 * From the right on a pointer, up from the bottom under a thumb.
 *
 * Panels are for quick work without losing your place, not for reading something that has its own
 * page. Editing an event has its own page; only creating one uses a panel.
 */
export function SheetPanel({ label, width, className, onClose, children }: SheetPanelProps) {
  return (
    <SheetShell
      hasCloseTrigger
      className={className}
      edge="right"
      label={label}
      pointerContent={PANEL_WIDTHS[width]}
      onClose={onClose}
    >
      {children}
    </SheetShell>
  );
}

export type ConfirmSheetProps = {
  title: string;
  /** `danger` asks for a red button. The others ask for the primary one. */
  status: 'danger' | 'warning' | 'accent';
  /** What the button that does nothing says: `Keep`, `Keep event`, `Not yet`, `Cancel`. */
  cancel: string;
  /** What the button that does it says. A node, so it can carry an icon. */
  confirm: ReactNode;
  isConfirmDisabled?: boolean;
  isPending?: boolean;
  onConfirm: () => void;
  onClose: () => void;
  /** The question, and anything it has to ask for: a typed name, a reason, a switch. */
  children: ReactNode;
};

/**
 * A blocking question, with a status mark and two buttons. `role="alertdialog"`, which is what it
 * is and what the e2e suite looks for.
 *
 * Presentation only, on purpose: it takes `isPending` and a plain `onConfirm` rather than running
 * anything itself, because its seven callers disagree about what confirming means -- one resolves
 * to a failure message, one validates a field first, one flips two switches on the way. The
 * behaviour sits in those callers, or in `ConfirmDialog` where the "run it and show what went
 * wrong" shape is shared.
 */
export function ConfirmSheet({
  title,
  status,
  cancel,
  confirm,
  isConfirmDisabled = false,
  isPending = false,
  onConfirm,
  onClose,
  children,
}: ConfirmSheetProps) {
  return (
    /*
      No cross. A question has two buttons and one of them is the way out, so a third control that
      also means "no" is one more thing to read and one more place to miss. Escape and -- on a
      phone -- a swipe down both still work, and both land on `cancel`.
    */
    <SheetShell
      isDetachedOnPointer
      edge="bottom"
      label={title}
      pointerContent={POINTER_CARD}
      role="alertdialog"
      onClose={onClose}
    >
      <SheetHeader className="gap-3">
        {/*
          The alert dialog's own status mark. It takes no context from its old parent -- it is a
          styled box around one of five icons -- so it came across unchanged, and a danger question
          looks exactly as it did.
        */}
        <AlertDialogIcon status={status} />
        <SheetHeading>{title}</SheetHeading>
      </SheetHeader>
      <SheetBody className="flex flex-col gap-3">{children}</SheetBody>
      <SheetFooter>
        {/*
          Through the sheet's own close, so saying no is animated like every other way out of it.
          `onPress={onClose}` would skip the exit.
        */}
        <SheetClose>
          <Button variant="tertiary">{cancel}</Button>
        </SheetClose>
        <Button
          isDisabled={isConfirmDisabled}
          isPending={isPending}
          variant={status === 'danger' ? 'danger' : 'primary'}
          onPress={onConfirm}
        >
          {confirm}
        </Button>
      </SheetFooter>
    </SheetShell>
  );
}

export type FormSheetProps = {
  title: string;
  onClose: () => void;
  /** The form, which brings its own buttons. */
  children: ReactNode;
};

/**
 * A short form that doesn't deserve a page: invite someone, name a category, schedule a publish.
 * Same shape as a question -- in front of you, a centred card once there is room -- because a form
 * you opened is the thing you are doing, not something beside it.
 *
 * Anything long enough to scroll, or that wants its own header and footer, is a `SheetPanel`.
 */
export function FormSheet({ title, onClose, children }: FormSheetProps) {
  return (
    // A form's buttons are its own and neither of them is "no", so it keeps the cross.
    <SheetShell
      hasCloseTrigger
      isDetachedOnPointer
      edge="bottom"
      label={title}
      pointerContent={POINTER_CARD}
      onClose={onClose}
    >
      <SheetHeader>
        <SheetHeading>{title}</SheetHeading>
      </SheetHeader>
      <SheetBody>{children}</SheetBody>
    </SheetShell>
  );
}
