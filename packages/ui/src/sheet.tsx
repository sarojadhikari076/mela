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

/*
 * Every overlay is one of three sheets (decision 410), on one rule:
 *
 * | | Phone (`< 600`) | `>= 600` |
 * |---|---|---|
 * | `SheetPanel`, work beside the page | Bottom, full width | Right, 28 to 36rem |
 * | `ConfirmSheet`, a blocking question | Bottom, full width | Bottom, a centred card |
 * | `FormSheet`, a short form | Bottom, full width | Bottom, a centred card |
 *
 * HeroUI's `placement` is one value on the root and must not be set in CSS (it fights the
 * scrollport), so `useIsCompactWindow` decides it in JavaScript.
 */

/** A panel's width on a pointer, capped so it never outgrows a narrow tablet. Written out for Tailwind's scanner. */
const PANEL_WIDTHS = {
  sm: 'w-[28rem] max-w-[92vw]',
  md: 'w-[32rem] max-w-[92vw]',
  lg: 'w-[36rem] max-w-[92vw]',
};

/**
 * A question or short form on a pointer: HeroUI's 28rem dialog measure, centred. `isDetached`
 * supplies the inset and rounding (a margin class can't beat React Aria's inline overscroll
 * margin); this caps the width.
 */
const POINTER_CARD = 'mx-auto w-[28rem] max-w-[calc(100%-1rem)]';

type SheetLifecycle = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onAnimationEnd: (isOpen: boolean) => void;
};

/**
 * Open for as long as it is rendered: the sheet closes itself, and tells the parent (which
 * unmounts it) only once the exit animation ends. `onOpenChange`, not `onClose`, which fires
 * the instant a close is requested.
 */
function useSheetLifecycle(
  onClose: () => void,
  shouldClose: (() => boolean) | undefined,
): SheetLifecycle {
  const [isOpen, setIsOpen] = useState(true);

  return {
    isOpen,
    onOpenChange: useCallback(
      (open: boolean) => {
        if (!open && (shouldClose?.() ?? true)) {
          setIsOpen(false);
        }
      },
      [shouldClose],
    ),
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
  /** The edge on a pointer. A phone is always the bottom, where the thumb is. */
  edge: 'right' | 'bottom';
  /** Size and shape on a pointer. A phone takes HeroUI's full-width default. */
  pointerContent: string;
  /** Float off the edge on a pointer. A phone's bottom sheet stays against its edge. */
  isDetachedOnPointer?: boolean;
  /** The caller's own dialog classes, at every width. */
  className?: string;
  hasCloseTrigger?: boolean;
  onClose: () => void;
  /** Asked before the sheet starts to close; false keeps it open, as an editor with changes does. */
  shouldClose?: () => boolean;
  children: ReactNode;
};

/** What all three sheets share: the edge, the backdrop, a sized panel, and a grip on a phone. */
function SheetShell({
  label,
  role,
  edge,
  pointerContent,
  isDetachedOnPointer = false,
  className = '',
  hasCloseTrigger = false,
  onClose,
  shouldClose,
  children,
}: SheetShellProps) {
  const isCompact = useIsCompactWindow();
  const { isOpen, onOpenChange, onAnimationEnd } = useSheetLifecycle(onClose, shouldClose);

  return (
    <SheetRoot
      isDetached={!isCompact && isDetachedOnPointer}
      isOpen={isOpen}
      placement={isCompact ? 'bottom' : edge}
      onAnimationEnd={onAnimationEnd}
      onOpenChange={onOpenChange}
    >
      <SheetBackdrop>
        <SheetContent className={isCompact ? '' : pointerContent}>
          <SheetDialog aria-label={label} className={className} role={role}>
            {/* Only a phone's sheet is dragged, so only it shows the grip. */}
            {isCompact && <SheetHandle />}
            {/*
              One cross per sheet, from here: a phone has no Escape and no page left to press.
              Just "Close", so it never shares words with the sheet's own submit button.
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
  /**
   * Asked when the close button, Escape, the backdrop or a swipe would close the panel: false
   * keeps it open, so an editor with unsaved changes can ask first (decision 1069).
   */
  shouldClose?: () => boolean;
  /** `SheetHeader`, `SheetBody` and `SheetFooter` from `@heroui/react`. */
  children: ReactNode;
};

/** Quick work over the page without losing your place: an order, a ticket type, the filters. */
export function SheetPanel({
  label,
  width,
  className,
  onClose,
  shouldClose,
  children,
}: SheetPanelProps) {
  return (
    <SheetShell
      hasCloseTrigger
      className={className}
      edge="right"
      label={label}
      pointerContent={PANEL_WIDTHS[width]}
      shouldClose={shouldClose}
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
 * A blocking question (`alertdialog`) with a status mark and two buttons. Presentation only:
 * `ConfirmDialog` holds the shared run-and-show-the-problem behaviour.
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
    // No cross: Cancel is already the way out, and Escape or a swipe land on it too.
    <SheetShell
      isDetachedOnPointer
      edge="bottom"
      label={title}
      pointerContent={POINTER_CARD}
      role="alertdialog"
      onClose={onClose}
    >
      <SheetHeader className="gap-3">
        <AlertDialogIcon status={status} />
        <SheetHeading>{title}</SheetHeading>
      </SheetHeader>
      <SheetBody className="flex flex-col gap-3">{children}</SheetBody>
      <SheetFooter>
        {/* Through the sheet's own close, so saying no animates like every other way out. */}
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

/** A short form in front of the page: invite someone, name a category. Longer ones are panels. */
export function FormSheet({ title, onClose, children }: FormSheetProps) {
  return (
    // A form's buttons are its own and neither means "no", so it keeps the cross.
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
