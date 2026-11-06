import { Logo } from '@ticketpulse/ui';
import { HeroField } from '@ticketpulse/ui/hero-field';
import type { ReactNode } from 'react';

export type AuthShellProps = { children: ReactNode };

/**
 * The frame of every page someone reaches before or instead of the dashboard.
 *
 * One centred column on the storefront's field, rather than the half-page photograph this used
 * to be. The photograph was a stock stage: it said nothing about the product, it was the one
 * image in the whole system nobody could change, and it left the form crowded into half a
 * screen. The field says what TicketPulse does — an event selling out — and it is the same
 * field as the two front doors, so arriving here from the marketing pages is continuous.
 *
 * Signing in is TicketPulse's own surface, so the accent stays the house red (doc 04): there is
 * no organiser yet to be branded for.
 */
export function AuthShell({ children }: AuthShellProps) {
  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden px-4 py-12">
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
        <Logo />
        {children}
      </div>
    </main>
  );
}
