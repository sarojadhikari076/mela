import { HeroField } from '@mela/ui/hero-field';
import type { ReactNode } from 'react';

export type HeroSectionProps = {
  children: ReactNode;
  /** On a phone, only as tall as its words, so what comes next shows above the fold. */
  compactAuto?: boolean;
};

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
export function HeroSection({ children, compactAuto = false }: HeroSectionProps) {
  return (
    <section className="relative overflow-hidden border-b border-separator">
      {/* The hero's red glow, drawn here and not by the field. It belongs to the storefront's
          hero, not to every page that wants a field, and it is what the hero looks like with no
          field at all. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -top-40 h-[36rem] bg-[radial-gradient(ellipse_at_top,color-mix(in_oklch,var(--accent)_28%,transparent),transparent_65%)]"
      />
      <HeroField />
      <div
        className={`relative mx-auto grid w-full grid-cols-[minmax(0,1fr)] max-w-site content-center items-center gap-10 px-4 py-10 sm:gap-14 sm:px-8 sm:py-16 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] ${compactAuto ? 'sm:min-h-[85svh]' : 'min-h-[85svh]'}`}
      >
        {children}
      </div>
    </section>
  );
}
