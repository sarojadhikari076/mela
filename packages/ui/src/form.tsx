'use client';

import { Form as HeroForm } from '@heroui/react';
import type { ComponentProps } from 'react';

import { FieldsetUntilHydrated } from './until-hydrated.js';

export type FormProps = ComponentProps<typeof HeroForm>;

/**
 * HeroUI's `Form`, with every field and button in it disabled until the form has hydrated
 * (decision 1103, which makes decision 554 every form's).
 *
 * A page shows the server's HTML before React takes each form over, and a form's state starts
 * from its saved values, so text typed in that moment is thrown away or, in a text area, lands in
 * front of what the server sent. A phone on a slow network is in that window for seconds; the
 * browser suite was in it often enough to fail a run. Disabled fields can't be typed in, look as
 * disabled fields do, which says to wait, and Playwright waits for them by itself. The apps import
 * this `Form`, never HeroUI's, which their lint config refuses.
 *
 * Only a full page load is ever disabled: a form opened in a drawer or reached by a link renders
 * after hydration, enabled from its first frame.
 */
export function Form({ children, ...props }: FormProps) {
  return (
    <HeroForm {...props}>
      <FieldsetUntilHydrated>{children}</FieldsetUntilHydrated>
    </HeroForm>
  );
}
