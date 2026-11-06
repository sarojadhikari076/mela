import { brandColor, type BrandColorId } from '@ticketpulse/contracts';
import { createContext, use, type ReactNode } from 'react';

import { COLORS } from './theme.js';

/**
 * The organiser's colour, for the one email that's being rendered. Mail clients read neither CSS
 * variables nor a class on an ancestor, so every accent has to be written into the element's own
 * style attribute: a context is how a button four levels down learns which hex to write.
 *
 * TicketPulse's own emails — a password reset, a sign-in notice — pass no organiser and keep the
 * house red, because they come from us, not from an organiser.
 */
const AccentContext = createContext<string>(COLORS.accent);

export type BrandProviderProps = { brand?: BrandColorId; children: ReactNode };

export function BrandProvider({ brand, children }: BrandProviderProps) {
  return <AccentContext value={accentOf(brand)}>{children}</AccentContext>;
}

/** The hex this email's accents are written in. */
export function useAccent(): string {
  return use(AccentContext);
}

/** The same, outside a component, for the frame that sets the context up. */
export function accentOf(brand: BrandColorId | undefined): string {
  return brand ? brandColor(brand).hex : COLORS.accent;
}
