import { cardVariants } from '@heroui/react';

/**
 * A card on a function's page, drawn as the dashboard's `Panel` is (A3): the storefront's cards
 * moved here kept their own markup, a section with its heading, and take this look.
 */
export const FUNCTION_CARD = cardVariants().base({ className: 'min-w-0 gap-4 p-5' });
