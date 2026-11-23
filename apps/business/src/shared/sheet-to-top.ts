import { createContext, useContext } from 'react';

/**
 * Back to a page sheet's top, for a form that changes all it shows, as a wizard's step does. Apart
 * from the sheet's frame, so a form reads it without the router the frame brings.
 */
export const SheetToTopContext = createContext<() => void>(() => undefined);

/** Scrolls the page sheet a form is in back to its top; nothing outside one. */
export function useSheetToTop(): () => void {
  return useContext(SheetToTopContext);
}
