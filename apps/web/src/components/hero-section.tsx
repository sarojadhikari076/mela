import type { ReactNode } from 'react';

import { HeroField } from './hero-field';

export type HeroSectionProps = { children: ReactNode };

/**
 * The storefront's hero: the field, two columns, and the room at the foot the field needs.
 *
 * One component rather than one shape copied into two pages, because the two front doors have to
 * be the same height and the same weight — a visitor crossing between them should feel one site,
 * not two — and two copies of a padding scale do not stay equal for long. The height is 85svh:
 * most of the window, so the field has room and the page has a horizon, with the last sliver
 * showing that there is more below. `svh` rather than `vh`, so a phone's address bar sliding
 * away does not resize the hero under the reader.
 *
 * The padding is deliberately small for that reason: it is there only for a window too short for
 * the rule, and anything bigger would drive the height itself and the 85 would stop being true.
 */
export function HeroSection({ children }: HeroSectionProps) {
  return (
    <section className="relative overflow-hidden border-b border-separator">
      <HeroField />
      <div className="relative mx-auto grid w-full max-w-site content-center items-center min-h-[85svh] gap-14 px-4 py-12 sm:px-8 sm:py-16 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        {children}
      </div>
    </section>
  );
}
