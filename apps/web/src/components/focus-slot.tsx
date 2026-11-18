'use client';

import { useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { FOCUS_SLOT_ID } from '../lib/focus-slot-id';

const noChange = () => () => undefined;

export type FocusSlotProps = { children: ReactNode };

/**
 * Draws a page's status, such as checkout's hold timer, into the focus header, so it stays in view
 * on a phone while the form scrolls. The header is the server's; this fills its slot once hydrated.
 */
export function FocusSlot({ children }: FocusSlotProps) {
  const slot = useSyncExternalStore(
    noChange,
    () => document.getElementById(FOCUS_SLOT_ID),
    () => null,
  );

  return slot ? createPortal(children, slot) : null;
}
