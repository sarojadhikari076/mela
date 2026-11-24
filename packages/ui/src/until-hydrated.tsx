'use client';

import type { ReactNode } from 'react';
import { useSyncExternalStore } from 'react';

const subscribe = () => () => undefined;

/**
 * False in the server's HTML and while React is taking the page over, true from the first render
 * after. Not an effect and a `useState`, so there is no frame in which a hydrated page still says
 * it is not.
 */
function useIsHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

export type FieldsetUntilHydratedProps = { children: ReactNode };

/**
 * A form's fields and buttons, disabled until the form's own component has hydrated (decision 554).
 *
 * Text typed into the server's HTML before React takes a form over is thrown away when it does,
 * because the form's state starts empty, and pressing the button then refuses an empty form. A phone
 * on a slow network is in that window for seconds. Disabled fields can't be typed in, so nothing is
 * lost, and they look as disabled fields do, which says to wait. A `fieldset` disables every native
 * control inside it, so no field needs to know. It has no box of its own (`contents`).
 */
export function FieldsetUntilHydrated({ children }: FieldsetUntilHydratedProps) {
  const isHydrated = useIsHydrated();

  // `presentation`, because this fieldset only disables: it is no group a screen reader should
  // announce, and an unnamed one around a whole form made `getByRole('group')` find two.
  return (
    <fieldset className="contents" disabled={!isHydrated} role="presentation">
      {children}
    </fieldset>
  );
}
