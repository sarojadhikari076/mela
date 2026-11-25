import { Logo } from '@mela/ui';
import { HeroField } from '@mela/ui/hero-field';
import type { ReactNode } from 'react';

import { AuthLanguage } from './auth-language';

export type AuthShellProps = {
  children: ReactNode;
  /**
   * Signed out, where the browser's choice is the language (decision 1123). Not where someone may
   * be signed in, since their account's language would win and the switch would do nothing.
   */
  canChooseLanguage?: boolean;
};

/**
 * The frame of every page someone reaches before or instead of the dashboard.
 *
 * One centred column on the storefront's field (decision 318), so the form has the whole screen
 * rather than half of it. The field says what Mela does — an event selling out — and it is the
 * same field as the two front doors, so arriving here from the marketing pages is continuous.
 *
 * Signing in is Mela's own surface, so the accent stays the house red (doc 04): there is
 * no organiser yet to be branded for.
 */
export function AuthShell({ children, canChooseLanguage = false }: AuthShellProps) {
  return (
    <main
      className="relative grid min-h-dvh place-items-center overflow-hidden px-4 py-12"
      id="main"
    >
      <HeroField />
      {/*
        The page's own colour, pooled under the form. On the storefront the words sit above the
        field and the mask keeps the two apart; a centred form sits in the middle of it, so it
        needs ground of its own. The page colour rather than a translucent card: doc 04 rules out
        glassmorphism, and a form has to be readable, not fashionable.
      */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_32rem_30rem_at_center,var(--background)_30%,transparent_72%)]"
      />
      {/* Above both, and the field takes no pointer events of its own. */}
      <div className="relative flex w-full max-w-sm flex-col gap-8">
        <div className="flex items-center justify-between gap-4">
          <Logo />
          {canChooseLanguage && <AuthLanguage />}
        </div>
        {children}
      </div>
    </main>
  );
}
